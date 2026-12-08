/**
 * The computer opponent: a small, fast 0x88 engine (alpha-beta, quiescence, piece-square tables) at club level, with a short opening book of
 * lines that Fischer and Carlsen are known for. chess.js still owns the rules of the real game; this only suggests a move.
 */

const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
const EP = 1, CASTLE = 2, DOUBLE = 3;
const KNIGHT_STEPS = [31, 33, 14, 18, -31, -33, -14, -18];
const KING_STEPS = [1, -1, 16, -16, 15, 17, -15, -17];
const DIAGONAL = [15, 17, -15, -17];
const STRAIGHT = [1, -1, 16, -16];
const MATE = 100000;

export type Position = { board: Int8Array; turn: 1 | -1; castling: number; ep: number; kings: [number, number] };

const encode = (from: number, to: number, promo = 0, flag = 0) => from | (to << 7) | (promo << 14) | (flag << 17);
const fromOf = (m: number) => m & 127;
const toOf = (m: number) => (m >> 7) & 127;
const promoOf = (m: number) => (m >> 14) & 7;
const flagOf = (m: number) => m >> 17;

export function parseFen(fen: string): Position {
  const [rows, turn, castling, ep] = fen.split(" ");
  const board = new Int8Array(128);
  const kings: [number, number] = [4, 116];
  rows.split("/").forEach((row, i) => {
    let file = 0;
    for (const ch of row) {
      if (ch >= "1" && ch <= "8") { file += Number(ch); continue; }
      const type = "pnbrqk".indexOf(ch.toLowerCase()) + 1;
      const sign = ch === ch.toLowerCase() ? -1 : 1;
      const sq = (7 - i) * 16 + file++;
      board[sq] = type * sign;
      if (type === KING) kings[sign === 1 ? 0 : 1] = sq;
    }
  });
  const rights = (castling.includes("K") ? 1 : 0) | (castling.includes("Q") ? 2 : 0) | (castling.includes("k") ? 4 : 0) | (castling.includes("q") ? 8 : 0);
  return { board, turn: turn === "w" ? 1 : -1, castling: rights, ep: ep === "-" ? -1 : (Number(ep[1]) - 1) * 16 + (ep.charCodeAt(0) - 97), kings };
}

function attacked(p: Position, sq: number, by: 1 | -1) {
  const b = p.board;
  for (const d of [15, 17]) { const s = sq - d * by; if (!(s & 0x88) && b[s] === PAWN * by) return true; }
  for (const d of KNIGHT_STEPS) { const s = sq + d; if (!(s & 0x88) && b[s] === KNIGHT * by) return true; }
  for (const d of KING_STEPS) { const s = sq + d; if (!(s & 0x88) && b[s] === KING * by) return true; }
  for (const d of DIAGONAL) for (let s = sq + d; !(s & 0x88); s += d) { if (b[s]) { if (b[s] === BISHOP * by || b[s] === QUEEN * by) return true; break; } }
  for (const d of STRAIGHT) for (let s = sq + d; !(s & 0x88); s += d) { if (b[s]) { if (b[s] === ROOK * by || b[s] === QUEEN * by) return true; break; } }
  return false;
}

/** Pseudo-legal moves; the caller rejects the ones that leave the king in check. With `loud`, only captures and promotions. */
function generate(p: Position, loud = false) {
  const moves: number[] = [];
  const b = p.board;
  const us = p.turn;
  for (let from = 0; from < 120; from++) {
    if (from & 0x88) { from += 7; continue; }
    const piece = b[from] * us;
    if (piece <= 0) continue;
    if (piece === PAWN) {
      const forward = 16 * us;
      const start = us === 1 ? 1 : 6;
      const last = us === 1 ? 7 : 0;
      const add = (to: number, flag = 0) => {
        if (to >> 4 === last) for (const promo of [QUEEN, KNIGHT, ROOK, BISHOP]) moves.push(encode(from, to, promo, flag));
        else moves.push(encode(from, to, 0, flag));
      };
      const one = from + forward;
      if (!b[one] && (!loud || one >> 4 === last)) {
        add(one);
        if (!loud && from >> 4 === start && !b[one + forward]) add(one + forward, DOUBLE);
      }
      for (const d of [forward - 1, forward + 1]) {
        const to = from + d;
        if (to & 0x88) continue;
        if (b[to] * us < 0) add(to);
        else if (to === p.ep) add(to, EP);
      }
      continue;
    }
    if (piece === KNIGHT || piece === KING) {
      for (const d of piece === KNIGHT ? KNIGHT_STEPS : KING_STEPS) {
        const to = from + d;
        if (to & 0x88 || b[to] * us > 0 || (loud && !b[to])) continue;
        moves.push(encode(from, to));
      }
    } else {
      const steps = piece === BISHOP ? DIAGONAL : piece === ROOK ? STRAIGHT : KING_STEPS;
      for (const d of steps) for (let to = from + d; !(to & 0x88); to += d) {
        if (b[to] * us > 0) break;
        if (!loud || b[to]) moves.push(encode(from, to));
        if (b[to]) break;
      }
    }
    if (piece === KING && !loud) {
      const home = us === 1 ? 4 : 116;
      const them = -us as 1 | -1;
      if (from !== home || attacked(p, home, them)) continue;
      const [short, long] = us === 1 ? [1, 2] : [4, 8];
      if (p.castling & short && b[home + 3] === ROOK * us && !b[home + 1] && !b[home + 2] && !attacked(p, home + 1, them) && !attacked(p, home + 2, them)) moves.push(encode(home, home + 2, 0, CASTLE));
      if (p.castling & long && b[home - 4] === ROOK * us && !b[home - 1] && !b[home - 2] && !b[home - 3] && !attacked(p, home - 1, them) && !attacked(p, home - 2, them)) moves.push(encode(home, home - 2, 0, CASTLE));
    }
  }
  return moves;
}

const RIGHTS = new Int8Array(128).fill(15);
RIGHTS[0] = 13; RIGHTS[7] = 14; RIGHTS[4] = 12; RIGHTS[112] = 7; RIGHTS[119] = 11; RIGHTS[116] = 3;

type Undo = { captured: number; capturedAt: number; castling: number; ep: number; piece: number };

/** Plays a move; returns null (and leaves the position untouched) if it would leave the mover's king in check. */
function make(p: Position, m: number): Undo | null {
  const b = p.board;
  const from = fromOf(m), to = toOf(m), flag = flagOf(m), us = p.turn;
  const piece = b[from];
  const capturedAt = flag === EP ? to - 16 * us : to;
  const undo: Undo = { captured: b[capturedAt], capturedAt, castling: p.castling, ep: p.ep, piece };
  b[capturedAt] = 0;
  b[from] = 0;
  b[to] = promoOf(m) ? promoOf(m) * us : piece;
  if (flag === CASTLE) {
    const [rookFrom, rookTo] = to > from ? [to + 1, to - 1] : [to - 2, to + 1];
    b[rookTo] = b[rookFrom];
    b[rookFrom] = 0;
  }
  if (piece * us === KING) p.kings[us === 1 ? 0 : 1] = to;
  p.castling &= RIGHTS[from] & RIGHTS[to];
  p.ep = flag === DOUBLE ? from + 16 * us : -1;
  p.turn = -us as 1 | -1;
  if (attacked(p, p.kings[us === 1 ? 0 : 1], p.turn)) { unmake(p, m, undo); return null; }
  return undo;
}

function unmake(p: Position, m: number, undo: Undo) {
  const b = p.board;
  const from = fromOf(m), to = toOf(m);
  const us = -p.turn as 1 | -1;
  b[from] = undo.piece;
  b[to] = 0;
  b[undo.capturedAt] = undo.captured;
  if (flagOf(m) === CASTLE) {
    const [rookFrom, rookTo] = to > from ? [to + 1, to - 1] : [to - 2, to + 1];
    b[rookFrom] = b[rookTo];
    b[rookTo] = 0;
  }
  if (undo.piece * us === KING) p.kings[us === 1 ? 0 : 1] = from;
  p.castling = undo.castling;
  p.ep = undo.ep;
  p.turn = us;
}

/** Count of legal move sequences; used to check the move generator against known results. */
export function perft(p: Position, depth: number): number {
  if (depth === 0) return 1;
  let total = 0;
  for (const m of generate(p)) {
    const undo = make(p, m);
    if (!undo) continue;
    total += perft(p, depth - 1);
    unmake(p, m, undo);
  }
  return total;
}

/* ---------------------------------------------------------------- evaluation */

const VALUE = [0, 100, 320, 330, 500, 900, 0];
// Piece-square tables from White's side, rank 8 first.
const TABLES: number[][] = [
  [],
  [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 27, 27, 10, 5, 5, 0, 0, 0, 25, 25, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -25, -25, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
];
const KING_END = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];

/** Score from the side to move's point of view, in centipawns. */
function evaluate(p: Position) {
  const b = p.board;
  let score = 0, heavy = 0, whiteBishops = 0, blackBishops = 0;
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) { sq += 7; continue; }
    const piece = b[sq];
    if (!piece) continue;
    const type = Math.abs(piece), sign = piece > 0 ? 1 : -1;
    const rank = sq >> 4, file = sq & 7;
    const cell = (sign === 1 ? 7 - rank : rank) * 8 + file;
    score += sign * (VALUE[type] + (type === KING ? 0 : TABLES[type][cell]));
    if (type !== PAWN && type !== KING) heavy += VALUE[type];
    if (type === BISHOP) { if (sign === 1) whiteBishops++; else blackBishops++; }
  }
  const endgame = heavy <= 2600;
  const table = endgame ? KING_END : TABLES[KING];
  const [wk, bk] = p.kings;
  score += table[(7 - (wk >> 4)) * 8 + (wk & 7)] - table[(bk >> 4) * 8 + (bk & 7)];
  if (whiteBishops > 1) score += 30;
  if (blackBishops > 1) score -= 30;
  return score * p.turn;
}

/* ---------------------------------------------------------------- search */

const TIMEOUT = Symbol("timeout");

function createSearch(p: Position, deadline: number) {
  let nodes = 0;
  const killers: number[][] = [];
  const tick = () => { if ((++nodes & 2047) === 0 && performance.now() > deadline) throw TIMEOUT; };
  const order = (moves: number[], ply: number) => {
    const k = killers[ply] ?? [];
    const rank = (m: number) => {
      const victim = Math.abs(p.board[toOf(m)]) || (flagOf(m) === EP ? PAWN : 0);
      if (victim) return 10000 + VALUE[victim] * 10 - VALUE[Math.abs(p.board[fromOf(m)])] / 10;
      if (promoOf(m)) return 9000 + VALUE[promoOf(m)];
      return m === k[0] ? 800 : m === k[1] ? 700 : 0;
    };
    return moves.map((m) => [rank(m), m]).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  };

  const quiesce = (alpha: number, beta: number, ply: number): number => {
    tick();
    const stand = evaluate(p);
    if (stand >= beta || ply > 12) return stand;
    if (stand > alpha) alpha = stand;
    for (const m of order(generate(p, true), ply)) {
      const undo = make(p, m);
      if (!undo) continue;
      const score = -quiesce(-beta, -alpha, ply + 1);
      unmake(p, m, undo);
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return alpha;
  };

  const search = (depth: number, alpha: number, beta: number, ply: number): number => {
    const check = attacked(p, p.kings[p.turn === 1 ? 0 : 1], -p.turn as 1 | -1);
    if (check && ply < 8) depth++;
    if (depth <= 0) return quiesce(alpha, beta, ply);
    tick();
    let legal = 0;
    for (const m of order(generate(p), ply)) {
      const quiet = !p.board[toOf(m)];
      const undo = make(p, m);
      if (!undo) continue;
      legal++;
      const score = -search(depth - 1, -beta, -alpha, ply + 1);
      unmake(p, m, undo);
      if (score >= beta) {
        if (quiet) killers[ply] = [m, killers[ply]?.[0] ?? 0];
        return score;
      }
      if (score > alpha) alpha = score;
    }
    if (!legal) return check ? -MATE + ply : 0;
    return alpha;
  };

  return { search };
}

const squareName = (sq: number) => `${"abcdefgh"[sq & 7]}${(sq >> 4) + 1}`;
export const positionKey = (fen: string) => fen.split(" ").slice(0, 2).join(" ");

export type EngineMove = { from: string; to: string; promotion?: "q" | "r" | "b" | "n" };

/**
 * A move for the side to play. `seen` lists earlier positions (see positionKey) so the engine doesn't shuffle into a repetition.
 * Among moves that are about equally good it picks at random, so games don't repeat.
 */
export function bestMove(fen: string, seen: string[] = [], maxDepth = 4, budgetMs = 1200): EngineMove | null {
  const p = parseFen(fen);
  const legal = generate(p).filter((m) => {
    const undo = make(p, m);
    if (undo) unmake(p, m, undo);
    return !!undo;
  });
  if (!legal.length) return null;
  const visited = new Set(seen);
  const keyAfter = () => {
    const rows: string[] = [];
    for (let rank = 7; rank >= 0; rank--) {
      let row = "", gap = 0;
      for (let file = 0; file < 8; file++) {
        const piece = p.board[rank * 16 + file];
        if (!piece) { gap++; continue; }
        const ch = "pnbrqk"[Math.abs(piece) - 1];
        row += (gap || "") + (piece > 0 ? ch.toUpperCase() : ch);
        gap = 0;
      }
      rows.push(row + (gap || ""));
    }
    return `${rows.join("/")} ${p.turn === 1 ? "w" : "b"}`;
  };

  const deadline = performance.now() + budgetMs;
  let scored = legal.map((m) => ({ m, score: 0 }));
  for (let depth = 1; depth <= maxDepth; depth++) {
    const { search } = createSearch(p, depth === 1 ? Infinity : deadline);
    const next: { m: number; score: number }[] = [];
    const snapshot = { board: p.board.slice(), turn: p.turn, castling: p.castling, ep: p.ep, kings: [...p.kings] as [number, number] };
    try {
      let best = -Infinity;
      for (const { m } of scored) {
        const undo = make(p, m)!;
        let score = -search(depth - 1, -Infinity, best === -Infinity ? Infinity : -(best - 30), 1);
        if (visited.has(keyAfter()) && score > -150) score -= 60;
        unmake(p, m, undo);
        next.push({ m, score });
        if (score > best) best = score;
      }
    } catch (error) {
      if (error !== TIMEOUT) throw error;
      Object.assign(p, snapshot);
      break;
    }
    scored = next.sort((a, b) => b.score - a.score);
    if (scored[0].score > MATE - 100) break;
  }

  const close = scored.filter((s) => s.score >= scored[0].score - 12 && Math.abs(s.score) < MATE - 100);
  const choice = close.length ? close[Math.floor(Math.random() * close.length)].m : scored[0].m;
  const promo = promoOf(choice);
  return { from: squareName(fromOf(choice)), to: squareName(toOf(choice)), ...(promo ? { promotion: "pnbrqk"[promo - 1] as "q" } : null) };
}

/* ---------------------------------------------------------------- openings */

/** Openings the two are well known for, in standard notation. */
const BOOK: { name: string; line: string }[] = [
  { name: "Ruy Lopez, a Fischer favourite", line: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6" },
  { name: "Fischer–Sozin Sicilian", line: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bc4 e6 Bb3 b5" },
  { name: "King's Indian, as Fischer played it", line: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6" },
  { name: "Berlin Defence, from Carlsen's matches", line: "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5" },
  { name: "Rossolimo Sicilian, a Carlsen choice", line: "e4 c5 Nf3 Nc6 Bb5 g6 O-O Bg7 Re1 e5" },
  { name: "Catalan, a Carlsen choice", line: "d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4" },
  { name: "London System, a Carlsen choice", line: "d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6" },
];

/** The next book move (in SAN) if the game so far follows one of the lines. */
export function bookMove(history: string[]): { san: string; name: string } | null {
  const clean = (san: string) => san.replace(/[+#!?]/g, "");
  const options = BOOK.flatMap(({ name, line }) => {
    const moves = line.split(" ");
    if (moves.length <= history.length || !history.every((san, i) => clean(san) === moves[i])) return [];
    return [{ san: moves[history.length], name }];
  });
  return options.length ? options[Math.floor(Math.random() * options.length)] : null;
}
