import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js";
import { easeInOut, easeOut, mesh, std, type Ctx } from "./kit";
import { createPieceSet, lacquer } from "./chess-pieces";
import { bestMove, bookMove, positionKey, type EngineMove } from "./chess-engine";

export type ChessUI = {
  /** The visitor's colour, or null before they have picked one. */
  side: Color | null;
  turn: Color;
  status: string;
  history: string[];
  over: boolean;
  /** How the game ended for the visitor, once it has. */
  result: "win" | "loss" | "draw" | null;
  check: boolean;
  promotion: boolean;
  thinking: boolean;
  /** The opening the computer is following, if any. */
  opening: string | null;
  canUndo: boolean;
};

const CELL = 3.2;
const TOP = 1.55; // top of the playing surface, local to the board group
const FILES = "abcdefgh";
/** Every visitor has their own game, kept in their own browser. */
const SAVE_KEY = "katalyst-chess";
const NAME: Record<Color, string> = { w: "White", b: "Black" };

const squareX = (file: number) => (file - 3.5) * CELL;
const squareZ = (rank: number) => (4.5 - rank) * CELL; // rank 1 is nearest the viewer
const toSquare = (file: number, rank: number) => `${FILES[file]}${rank}` as Square;
const posOf = (sq: Square) => new THREE.Vector3(squareX(FILES.indexOf(sq[0])), TOP, squareZ(Number(sq[1])));

export function buildChess(ctx: Ctx, x: number, y: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  // a checkered board in white and dark moss green, matte enough that lamps never glare off it
  const frame = lacquer("#26301a", 0.5, 0.25);
  const light = lacquer("#f1eee4", 0.62, 0.08);
  const dark = lacquer("#3d4d26", 0.62, 0.08);
  const inlay = std("#c9a052", 0.3, 1);

  /* ----- the board ----- */
  const size = CELL * 8 + 2.4;
  group.add(mesh(new RoundedBoxGeometry(size, 1.3, size, 3, 0.28), frame, [0, 0.65, 0]));
  // a thin brass line between the playing squares and the border
  for (const side of [-1, 1]) {
    group.add(mesh(new THREE.BoxGeometry(CELL * 8 + 0.44, 0.05, 0.16), inlay, [0, 1.315, side * (CELL * 4 + 0.14)]));
    group.add(mesh(new THREE.BoxGeometry(0.16, 0.05, CELL * 8 + 0.12), inlay, [side * (CELL * 4 + 0.14), 1.315, 0]));
  }
  const tileGeo3 = new THREE.BoxGeometry(CELL, 0.3, CELL);
  for (let f = 0; f < 8; f++) for (let r = 1; r <= 8; r++) {
    const tile = mesh(tileGeo3, (f + r) % 2 === 1 ? light : dark, [squareX(f), TOP - 0.15, squareZ(r)]);
    tile.castShadow = false;
    ctx.pick(tile, { kind: "chess", square: toSquare(f, r) });
    group.add(tile);
  }

  /* ----- pieces ----- */
  const carve = createPieceSet();
  type Piece = { group: THREE.Group; pick: { kind: "chess"; square: Square }; type: PieceSymbol; color: Color };
  const makePiece = (type: PieceSymbol, color: Color, square: Square): Piece => {
    const holder = carve(type, color);
    const pick = { kind: "chess" as const, square };
    ctx.pick(holder, pick);
    holder.position.copy(posOf(square));
    group.add(holder);
    return { group: holder, pick, type, color };
  };

  const drop = (p: Piece) => { group.remove(p.group); ctx.unpick(p.group); };

  let pieces = new Map<Square, Piece>();
  const game = new Chess();

  /* ----- markers ----- */
  const markerGeo = new THREE.RingGeometry(1.15, 1.45, 40).rotateX(-Math.PI / 2);
  const dotGeo = new THREE.CircleGeometry(0.55, 24).rotateX(-Math.PI / 2);
  const tileGeo = new THREE.PlaneGeometry(CELL, CELL).rotateX(-Math.PI / 2);
  const basic = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false });
  const selectedMark = new THREE.Mesh(tileGeo, basic("#ffd84a", 0.55));
  const lastA = new THREE.Mesh(tileGeo, basic("#e8c547", 0.38));
  const lastB = new THREE.Mesh(tileGeo, basic("#e8c547", 0.38));
  const checkMark = new THREE.Mesh(markerGeo, basic("#ff3b3b", 0.95));
  for (const m of [selectedMark, lastA, lastB, checkMark]) { m.visible = false; m.position.y = TOP + 0.02; m.renderOrder = 2; group.add(m); }
  const dotMat = basic("#d89a1e", 0.92);
  const ringMat = basic("#ff5a4d", 0.9);
  const dots: THREE.Mesh[] = [];
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 28; i++) {
    const d = new THREE.Mesh(dotGeo, dotMat); d.visible = false; d.position.y = TOP + 0.03; d.renderOrder = 3;
    const rg = new THREE.Mesh(markerGeo, ringMat); rg.visible = false; rg.position.y = TOP + 0.03; rg.renderOrder = 3;
    dots.push(d); rings.push(rg); group.add(d, rg);
  }
  const place = (m: THREE.Object3D, sq: Square) => { m.visible = true; m.position.x = squareX(FILES.indexOf(sq[0])); m.position.z = squareZ(Number(sq[1])); };

  /* ----- state ----- */
  let selected: Square | null = null;
  let targets: Move[] = [];
  let pending: { from: Square; to: Square } | null = null;
  let side: Color | null = null;
  let thinking = false;
  let opening: string | null = null;
  let request = 0;
  let cpuTimer = 0;
  let worker: Worker | null = null;
  let onState: (ui: ChessUI) => void = () => {};
  let last: [Square, Square] | null = null;

  const statusText = () => {
    if (!side) return "Pick your side";
    if (game.isCheckmate()) return game.turn() === side ? "Checkmate. The computer wins" : "Checkmate. You win";
    if (game.isStalemate()) return "Stalemate. A draw";
    if (game.isInsufficientMaterial()) return "Draw by insufficient material";
    if (game.isThreefoldRepetition()) return "Draw by repetition";
    if (game.isDraw()) return "Draw";
    if (game.turn() !== side) return "Computer is thinking…";
    return game.inCheck() ? "Check! Your move" : `Your move (${NAME[side]})`;
  };
  const save = () => {
    try {
      if (side) localStorage.setItem(SAVE_KEY, JSON.stringify({ side, moves: game.history() }));
      else localStorage.removeItem(SAVE_KEY);
    } catch { /* private browsing: the game just lasts for this visit */ }
  };
  const result = (): ChessUI["result"] => {
    if (!side || !game.isGameOver()) return null;
    if (!game.isCheckmate()) return "draw";
    return game.turn() === side ? "loss" : "win";
  };
  const emit = () => onState({
    side, turn: game.turn(), status: statusText(), history: game.history(), over: game.isGameOver(), result: result(), check: game.inCheck(),
    promotion: !!pending, thinking, opening, canUndo: !!side && game.history().length > (side === "b" ? 1 : 0),
  });

  const refreshMarks = () => {
    selectedMark.visible = false;
    dots.forEach((d) => (d.visible = false));
    rings.forEach((r) => (r.visible = false));
    if (selected) {
      place(selectedMark, selected);
      let di = 0, ri = 0;
      const seen = new Set<string>();
      for (const m of targets) {
        if (seen.has(m.to)) continue;
        seen.add(m.to);
        if (m.captured || m.flags.includes("e")) { if (ri < rings.length) place(rings[ri++], m.to); }
        else if (di < dots.length) place(dots[di++], m.to);
      }
    }
    if (last) { place(lastA, last[0]); place(lastB, last[1]); } else { lastA.visible = false; lastB.visible = false; }
    checkMark.visible = false;
    if (game.inCheck()) {
      const king = (["a", "b", "c", "d", "e", "f", "g", "h"] as const).flatMap((f) => [1, 2, 3, 4, 5, 6, 7, 8].map((r) => `${f}${r}` as Square)).find((sq) => { const p = game.get(sq); return p?.type === "k" && p.color === game.turn(); });
      if (king) place(checkMark, king);
    }
  };

  const clearSelection = () => { selected = null; targets = []; refreshMarks(); };

  /* ----- tweens ----- */
  type Tween = { obj: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; start: number; dur: number; arc: number; done?: () => void };
  const tweens: Tween[] = [];
  const fades: { obj: THREE.Object3D; start: number; dur: number; done: () => void }[] = [];
  let clock = 0;
  const slide = (obj: THREE.Object3D, to: THREE.Vector3, dur = 0.5, arc = 1.8, done?: () => void) => tweens.push({ obj, from: obj.position.clone(), to, start: clock, dur, arc, done });
  ctx.onTick((_dt, time) => {
    clock = time;
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      const t = Math.min((time - tw.start) / tw.dur, 1);
      const e = easeInOut(t);
      tw.obj.position.lerpVectors(tw.from, tw.to, e);
      tw.obj.position.y += Math.sin(e * Math.PI) * tw.arc;
      if (t >= 1) { tweens.splice(i, 1); tw.done?.(); }
    }
    for (let i = fades.length - 1; i >= 0; i--) {
      const f = fades[i];
      const t = Math.min((time - f.start) / f.dur, 1);
      f.obj.scale.setScalar(Math.max(0.001, 1 - easeOut(t)));
      f.obj.position.y += 0.05;
      if (t >= 1) { fades.splice(i, 1); f.done(); }
    }
    if (checkMark.visible) checkMark.scale.setScalar(1 + Math.sin(time * 6) * 0.06);
  });

  const removePiece = (p: Piece) => { ctx.unpick(p.group); fades.push({ obj: p.group, start: clock, dur: 0.35, done: () => group.remove(p.group) }); };

  const rebuild = (pop = false) => {
    for (const p of pieces.values()) drop(p);
    pieces = new Map();
    game.board().flat().forEach((cell) => {
      if (!cell) return;
      const piece = makePiece(cell.type, cell.color, cell.square);
      pieces.set(cell.square, piece);
      if (pop) {
        const delay = FILES.indexOf(cell.square[0]) * 0.03 + Number(cell.square[1]) * 0.02;
        piece.group.scale.setScalar(0.001);
        const t0 = clock + delay;
        const grow = () => {
          const t = Math.min((clock - t0) / 0.35, 1);
          piece.group.scale.setScalar(Math.max(0.001, easeOut(t)));
          if (t < 1) requestAnimationFrame(grow);
        };
        requestAnimationFrame(grow);
      }
    });
  };

  const applyMove = (mv: Move) => {
    const moving = pieces.get(mv.from);
    if (!moving) { rebuild(); return; }
    pieces.delete(mv.from);
    if (mv.captured) {
      const capSq = (mv.flags.includes("e") ? `${mv.to[0]}${mv.from[1]}` : mv.to) as Square;
      const victim = pieces.get(capSq);
      if (victim) { pieces.delete(capSq); removePiece(victim); }
    }
    if (mv.flags.includes("k") || mv.flags.includes("q")) {
      const rank = mv.from[1];
      const [rf, rt] = mv.flags.includes("k") ? [`h${rank}`, `f${rank}`] : [`a${rank}`, `d${rank}`];
      const rook = pieces.get(rf as Square);
      if (rook) { pieces.delete(rf as Square); pieces.set(rt as Square, rook); rook.pick.square = rt as Square; slide(rook.group, posOf(rt as Square), 0.5, 1.2); }
    }
    moving.pick.square = mv.to;
    pieces.set(mv.to, moving);
    slide(moving.group, posOf(mv.to), 0.5, mv.piece === "n" ? 3.2 : 1.8, () => {
      if (!mv.promotion) return;
      drop(moving);
      const promoted = makePiece(mv.promotion, mv.color, mv.to);
      pieces.set(mv.to, promoted);
    });
  };

  /* ----- computer opponent: an opening book, then the engine in a worker ----- */
  const finish = (mv: Move) => {
    last = [mv.from, mv.to];
    applyMove(mv);
    clearSelection();
    save();
    emit();
  };
  const stopThinking = () => { window.clearTimeout(cpuTimer); request++; thinking = false; };
  const think = (fen: string, seen: string[]) => new Promise<EngineMove | null>((resolve) => {
    const local = () => resolve(bestMove(fen, seen));
    try {
      worker ??= new Worker(new URL("./chess-worker.ts", import.meta.url), { type: "module" });
      const id = request;
      worker.onmessage = (e: MessageEvent<{ id: number; move: EngineMove | null }>) => { if (e.data.id === id) resolve(e.data.move); };
      worker.onerror = () => { worker?.terminate(); worker = null; local(); };
      worker.postMessage({ id, fen, seen });
    } catch { local(); }
  });
  const queueCpu = () => {
    stopThinking();
    if (!side || game.isGameOver() || game.turn() === side) return;
    thinking = true;
    const id = request;
    const started = performance.now();
    const history = game.history({ verbose: true });
    const booked = bookMove(history.map((m) => m.san));
    const choice: Promise<EngineMove | { san: string } | null> = booked ? Promise.resolve(booked) : think(game.fen(), history.map((m) => positionKey(m.before)));
    void choice.then((move) => {
      if (id !== request || !move) return;
      // a short pause, so the reply never lands on top of the visitor's own move
      cpuTimer = window.setTimeout(() => {
        if (id !== request) return;
        thinking = false;
        opening = booked?.name ?? null;
        finish(game.move("san" in move ? move.san : move));
      }, Math.max(0, 750 - (performance.now() - started)));
    });
  };

  const commit = (from: Square, to: Square, promotion?: PieceSymbol) => {
    const mv = game.move({ from, to, promotion });
    pending = null;
    thinking = !game.isGameOver();
    finish(mv);
    queueCpu();
  };

  const reset = () => {
    stopThinking();
    game.reset(); last = null; pending = null; selected = null; targets = []; opening = null;
    tweens.length = 0; fades.length = 0;
  };

  /* ----- public API ----- */
  const api = {
    set onState(cb: (ui: ChessUI) => void) { onState = cb; emit(); },
    side: () => side,
    /** What tapping a square would do right now: pick up a piece, move the picked one there, or nothing. */
    intent(sq: Square): "piece" | "target" | null {
      if (!side || game.turn() !== side) return null;
      if (targets.some((m) => m.to === sq)) return "target";
      return game.get(sq)?.color === side && game.moves({ square: sq }).length ? "piece" : null;
    },
    /** A click on a square (a tile or a piece standing on it). */
    click(sq: Square) {
      if (!side || game.turn() !== side || pending || game.isGameOver()) return;
      const target = targets.find((m) => m.to === sq);
      if (selected && target) {
        if (target.promotion) { pending = { from: selected, to: sq }; emit(); return; }
        commit(selected, sq);
        return;
      }
      const piece = game.get(sq);
      if (piece && piece.color === side && sq !== selected) {
        selected = sq;
        targets = game.moves({ square: sq, verbose: true });
        refreshMarks();
      } else clearSelection();
    },
    promote(type: PieceSymbol) { if (pending) commit(pending.from, pending.to, type); },
    cancelPromotion() { pending = null; clearSelection(); emit(); },
    /** Start a fresh game playing this colour. */
    start(color: Color) {
      reset(); side = color;
      rebuild(true); refreshMarks(); save(); emit();
      queueCpu();
      emit();
    },
    /** Back to choosing a colour. */
    newGame() { reset(); side = null; rebuild(true); refreshMarks(); save(); emit(); },
    undo() {
      stopThinking();
      if (!side || !game.history().length) return;
      game.undo();
      if (game.turn() !== side && game.history().length) game.undo();
      const h = game.history({ verbose: true });
      last = h.length ? [h[h.length - 1].from, h[h.length - 1].to] : null;
      pending = null; selected = null; targets = []; opening = null;
      tweens.length = 0; fades.length = 0;
      rebuild(); refreshMarks(); save(); emit();
      queueCpu();
    },
    dispose() { stopThinking(); worker?.terminate(); worker = null; },
  };

  // pick up this visitor's unfinished game
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") as { side?: string; moves?: string[] } | null;
    if (saved && (saved.side === "w" || saved.side === "b")) {
      for (const san of saved.moves ?? []) game.move(san);
      side = saved.side;
      const h = game.history({ verbose: true });
      last = h.length ? [h[h.length - 1].from, h[h.length - 1].to] : null;
    }
  } catch { game.reset(); side = null; }

  rebuild();
  refreshMarks();
  queueCpu();
  ctx.scene.add(group);
  return { group, api };
}
