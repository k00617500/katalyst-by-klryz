import * as THREE from "three";
import { whenReady } from "@/components/animations/ready";
import { resolveChristmas } from "@/lib/christmas";
import { buildHoliday } from "./holiday";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createCtx, disposeTree, easeInOut } from "./kit";
import {
  CASE, WALL, buildBookcase, buildRoom, checkerTray, discoBall, handledVase, knot, mushroomLamp, paintFor, pinkVase, porcelainVase, scallopBowl,
  spottedCup, trailingPlant, twistCandle, wavyMirror, wavyVase,
} from "./furniture";
import { createJournalShelf, type BookPick, type ShelfBook } from "./journal-books";
import { buildDonutLamp, buildGlowBall, buildHirono, buildHironoCrow, createSmiskiKit, wiggle } from "./characters";
import { buildCalendar, buildClock, shelfClockDebug } from "./gadgets";
import { buildChess, type ChessUI } from "./chess-board";
import type { Square } from "chess.js";

export type ShelfEvents = {
  onFocus?: (focused: boolean) => void;
  onLamp?: (on: boolean) => void;
  onChess?: (ui: ChessUI) => void;
  onBook?: (slug: string) => void;
  /** The book the tip is pointing at: the one under the mouse, or each cover in turn. */
  onTip?: (slug: string | null) => void;
};

const OVERVIEW = { minDistance: 100, maxDistance: 600, minPolar: 0.85, maxPolar: 1.7, azimuth: 0.6 };
// anything wider than a phone looks to the right, so the floor lamp and chair share the frame with the bookcase
const TALL = 0.64;
const overviewTarget = (aspect: number) => new THREE.Vector3(aspect < TALL ? 0 : 60, 119, 0);
const OVERVIEW_DIRECTION = new THREE.Vector3(0, Math.sin(0.14), Math.cos(0.14));
const PLAY_LOOK = new THREE.Vector3(0, 1.6, 1.4);
const PLAY_DIRECTION = new THREE.Vector3(0, Math.cos(0.36), Math.sin(0.36)); // from the player's seat, 21° off straight down, so pieces don't hide each other

export function createShelfScene(host: HTMLElement, startDark: boolean, books: ShelfBook[], events: ShelfEvents = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps painted colours true
  renderer.toneMappingExposure = 1;
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;outline:none;touch-action:pan-y;";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  pmrem.dispose();

  const kit = createCtx(scene, env, startDark);
  const { ctx } = kit;

  /* ----- lights ----- */
  const hemi = new THREE.HemisphereLight("#ffffff", "#b9ad98", 0.6);
  const key = new THREE.DirectionalLight("#fff3e0", 2.4);
  key.position.set(100, 210, 180);
  key.target.position.set(40, 100, 0);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(window.innerWidth > 900 ? 4096 : 2048);
  Object.assign(key.shadow.camera, { left: -190, right: 190, top: 160, bottom: -150, near: 60, far: 600 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.6;
  key.shadow.radius = 3;
  const rim = new THREE.DirectionalLight("#7aa2ff", 0);
  rim.position.set(-120, 120, 80);
  scene.add(hemi, key, key.target, rim);

  /* ----- the room, the red bookcase and everything on it (bottom board to top, left column then right) ----- */
  buildRoom(ctx);
  buildBookcase(ctx);
  const [A0, A1, A2, A3, A4, A5] = CASE.left;
  const [B0, B1, B2, B3, B4, B5] = CASE.right;
  const smiski = createSmiskiKit(ctx);
  const disposers: (() => void)[] = [];
  const decor = new THREE.Group();
  scene.add(decor);

  // the journal's own books fill the case: covers face-out first (one each), then rows spine-out and piles lying flat
  const journal = createJournalShelf(ctx, decor);
  disposers.push(journal.dispose);
  let next = 0;
  const take = (count: number) => (books.length ? Array.from({ length: count }, () => books[next++ % books.length]) : []);
  for (const spot of [[-31, A4, -2], [11, B3, -3], [11, B0, -2], [11, B4, -4]] as const) {
    const [book] = take(1);
    if (book) journal.faceOut(book, spot[0], spot[1], spot[2]);
  }
  journal.row(take(4), -20, A4, 0, 1);
  journal.row(take(4), 23.5, B3, 0, 2);
  journal.row(take(4), -27.5, A0, 0, 5);

  // bottom: a disco ball and a white lamp; the red knot and a porcelain jar
  discoBall(decor, -34.5, A0, 3);
  mushroomLamp(ctx, decor, -6.8, A0, 2, "#f4efe4", 0.72);
  knot(decor, 27, B0, 3);
  porcelainVase(decor, 36.2, B0, 4);

  // two Hironos on the checkerboard tray; the glowing friend and a scalloped bowl
  const tray = checkerTray(decor, -21.2, A1, 1);
  buildHirono(ctx, -29, tray, 2);
  buildHironoCrow(ctx, -13, tray, 1);
  buildGlowBall(ctx, smiski, 14.5, B1, 1);
  scallopBowl(decor, 34, B1, 4);

  // the chess board and its candle; the flip calendar and a little green lamp
  const chess = buildChess(ctx, -23, A2, 0);
  const home = chess.group.position.clone();
  disposers.push(chess.api.dispose);
  twistCandle(ctx, decor, -4.6, A2, 6);
  disposers.push(buildCalendar(ctx, 18, B2, 0).dispose);
  mushroomLamp(ctx, decor, 36.8, B2, 4, "#2f9e55", 0.55);

  // the amber donut lamp and the wavy mirror; a cobalt vase beside a cover
  const lamp = buildDonutLamp(ctx, -28.4, A3, 0);
  wavyMirror(decor, -9, A3, -2);
  wavyVase(decor, 31.5, B4, 1, "#1c34b8", 16, 4.8);

  // top left: a pile with the orange lamp and a pink vase, and the tall green vase; top right: the clock and the ivy
  const high = journal.pile(take(3), -26, A5, 0, 9);
  mushroomLamp(ctx, decor, -31, high, 0, "#d5202b", 1.1);
  wavyVase(decor, -18.5, high, 1, "#ee93ad", 14, 4);
  handledVase(decor, -5.5, A5, 2);
  disposers.push(buildClock(ctx, 11.5, B5, 2).dispose);
  trailingPlant(ctx, 31, B5, 3);

  // on the very top: a Smiski keeping watch, a pink vase and the spotted cup
  const watcher = smiski.make("stand", { light: true });
  watcher.position.set(-33, CASE.height, 4);
  watcher.rotation.y = 0.3;
  decor.add(watcher);
  pinkVase(decor, 12, CASE.height, 0);
  spottedCup(decor, 29, CASE.height, 4);
  decor.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // December 1 to January 6 (or whatever the admin's Christmas setting says): snowballs and a reindeer move in
  let disposed = false;
  void resolveChristmas().then((on) => {
    if (on && !disposed) buildHoliday(ctx, scene, { left: CASE.left, right: CASE.right, top: CASE.height });
  });

  /* ----- the table you play at: its own little scene, so nothing on the shelf gets in the way ----- */
  const playScene = new THREE.Scene();
  playScene.environment = env;
  const playHemi = new THREE.HemisphereLight("#ffffff", "#8b857e", 0.7);
  const playKey = new THREE.DirectionalLight("#fff4e4", 1.2);
  playKey.position.set(-22, 55, 30);
  playKey.castShadow = true;
  playKey.shadow.mapSize.set(1024, 1024);
  Object.assign(playKey.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 10, far: 140 });
  playKey.shadow.normalBias = 0.3;
  const tableMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), tableMat);
  table.position.y = -0.02;
  table.receiveShadow = true;
  const playRim = new THREE.DirectionalLight("#cfe0ff", 0.9);
  playRim.position.set(30, 26, -40);
  playScene.add(playHemi, playKey, playRim, table);

  /* ----- camera, controls, post-processing ----- */
  const camera = new THREE.PerspectiveCamera(32, 1, 5, 1200);
  const fitDistance = (aspect: number) => {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // a tall screen leaves room above the shelf for the buttons
    return Math.max((aspect < 0.9 ? 152 : 145) / t, (aspect < TALL ? 52 : 118) / (t * aspect)) + 8;
  };
  // far enough that the whole board fits, whichever way the screen is turned
  const playDistance = () => {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    return Math.max(15.6 / t, 14.8 / (t * camera.aspect)) + 6;
  };
  camera.position.copy(overviewTarget(1.5)).addScaledVector(OVERVIEW_DIRECTION, 480);

  // Ctrl + wheel (or a trackpad pinch) zooms; a plain wheel scrolls the page. Registered before OrbitControls so it can stop its handler.
  const gate = (e: WheelEvent) => { if (!e.ctrlKey) e.stopImmediatePropagation(); };
  canvas.addEventListener("wheel", gate, { passive: true });
  const controls = new OrbitControls(camera, canvas);
  canvas.style.touchAction = "pan-y"; // OrbitControls sets "none"; keep the page scrollable with one finger
  controls.target.copy(overviewTarget(1.5));
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = false;
  controls.zoomSpeed = 0.7;
  controls.rotateSpeed = 0.6;
  const applyLimits = (l: typeof OVERVIEW) => {
    controls.minDistance = l.minDistance;
    controls.maxDistance = l.maxDistance;
    controls.minPolarAngle = l.minPolar;
    controls.maxPolarAngle = l.maxPolar;
    controls.minAzimuthAngle = -l.azimuth;
    controls.maxAzimuthAngle = l.azimuth;
  };
  applyLimits(OVERVIEW);

  const size = new THREE.Vector2(1, 1);
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  const bloom = new UnrealBloomPass(size.clone(), 0.12, 0.4, 1);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let interacted = false;
  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    size.set(w, h);
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (focused) {
      // the panel takes some of the room just after the board opens, so aim again even mid-flight
      if (tween) tween.toPos = PLAY_LOOK.clone().addScaledVector(PLAY_DIRECTION, playDistance());
      else {
        const dir = camera.position.clone().sub(controls.target).normalize();
        camera.position.copy(controls.target).addScaledVector(dir, playDistance());
        controls.maxDistance = playDistance() * 1.5;
      }
    } else if (intro && tween) {
      const look = overviewTarget(camera.aspect);
      tween.toTarget = look;
      tween.toPos = look.clone().addScaledVector(OVERVIEW_DIRECTION, fitDistance(camera.aspect));
    } else if (!interacted && !tween) {
      controls.target.copy(overviewTarget(camera.aspect));
      camera.position.copy(controls.target).addScaledVector(OVERVIEW_DIRECTION, fitDistance(camera.aspect));
    }
  };

  /* ----- theme ----- */
  const background = new THREE.Color();
  const playBackground = new THREE.Color();
  ctx.onTheme((dark) => {
    background.copy(paintFor(dark ? WALL.dark : WALL.light));
    scene.background = background;
    scene.environmentIntensity = dark ? 0.26 : 0.48;
    hemi.intensity = dark ? 0.24 : 0.45;
    hemi.color.set(dark ? "#8f93b8" : "#fff6ee");
    hemi.groundColor.set(dark ? "#2a1a10" : "#6d5a55");
    key.intensity = dark ? 0.6 : 1.5;
    key.color.set(dark ? "#ffd9ae" : "#fff8ee");
    rim.intensity = dark ? 0.28 : 0;
    bloom.strength = dark ? 0.42 : 0.1;
    bloom.threshold = dark ? 1.15 : 1.35;
    bloom.radius = dark ? 0.55 : 0.35;
    playBackground.set(dark ? "#1b1816" : "#c9cacf");
    playScene.background = playBackground;
    playScene.environmentIntensity = dark ? 0.35 : 0.45;
    tableMat.color.set(dark ? "#2a2522" : "#b4b6bc");
    playHemi.intensity = dark ? 0.45 : 0.7;
  });

  /* ----- playing chess ----- */
  let focused = false;
  let intro = false;
  let saved: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  type CamTween = { t0: number; dur: number; fromPos: THREE.Vector3; toPos: THREE.Vector3; fromTarget: THREE.Vector3; toTarget: THREE.Vector3; done: () => void };
  let tween: CamTween | null = null;
  const flyTo = (pos: THREE.Vector3, look: THREE.Vector3, done: () => void, dur = 0.7) => {
    tween = { t0: performance.now(), dur: dur * 1000, fromPos: camera.position.clone(), toPos: pos, fromTarget: controls.target.clone(), toTarget: look, done };
    controls.enabled = false;
    applyLimits({ minDistance: 5, maxDistance: 900, minPolar: 0, maxPolar: 1.75, azimuth: 1.4 });
  };
  const seatPlayer = () => { chess.group.rotation.y = chess.api.side() === "b" ? Math.PI : 0; };
  /** Jumps to the end of the opening camera move, so a click never has to wait for it. */
  const finishIntro = () => {
    if (!intro || !tween) return;
    const { toPos, toTarget, done } = tween;
    camera.position.copy(toPos);
    controls.target.copy(toTarget);
    tween = null;
    done();
  };
  /** The shelf swings into view when the page opens. */
  const playIntro = () => {
    if (focused || interacted || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const look = overviewTarget(camera.aspect);
    const distance = fitDistance(camera.aspect);
    controls.target.copy(look);
    camera.position.copy(look).addScaledVector(new THREE.Vector3(-0.55, 0.32, 0.77).normalize(), distance * 1.7);
    intro = true;
    flyTo(look.clone().addScaledVector(OVERVIEW_DIRECTION, distance), look, () => { intro = false; applyLimits(OVERVIEW); controls.enabled = true; }, 2.4);
  };
  const focusBoard = () => {
    finishIntro();
    if (focused || tween) return;
    saved = { pos: camera.position.clone(), target: controls.target.clone() };
    focused = true;
    playScene.add(chess.group);
    chess.group.position.set(0, 0, 0);
    seatPlayer();
    renderPass.scene = playScene;
    bloom.enabled = false;
    const dist = playDistance();
    const pos = PLAY_LOOK.clone().addScaledVector(PLAY_DIRECTION, dist);
    controls.target.copy(PLAY_LOOK);
    camera.position.copy(PLAY_LOOK).addScaledVector(new THREE.Vector3(0, 0.75, 0.66), dist * 1.3);
    flyTo(pos, PLAY_LOOK.clone(), () => { applyLimits({ minDistance: 30, maxDistance: playDistance() * 1.5, minPolar: 0.02, maxPolar: 1.1, azimuth: 0.9 }); controls.enabled = true; });
    events.onFocus?.(true);
  };
  const exitFocus = () => {
    if (!focused || !saved) return;
    focused = false;
    scene.add(chess.group);
    chess.group.position.copy(home);
    chess.group.rotation.y = 0;
    renderPass.scene = scene;
    bloom.enabled = true;
    controls.target.copy(saved.target);
    camera.position.copy(saved.target).lerp(saved.pos, 0.85);
    flyTo(saved.pos, saved.target, () => { applyLimits(OVERVIEW); controls.enabled = true; }, 0.5);
    events.onFocus?.(false);
  };

  /* ----- picking ----- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hit = () => {
    ray.setFromCamera(ndc, camera);
    let found: THREE.Intersection | undefined;
    if (focused) {
      // a tap that grazes a tall piece still reaches the piece or square behind it that can actually be used
      const under = ray.intersectObject(chess.group, true).filter((h) => h.object.userData.pick);
      const intent = (h: THREE.Intersection) => chess.api.intent((h.object.userData.pick as { square: Square }).square);
      found = (under[0] && intent(under[0]) === "piece" ? under[0] : undefined) ?? under.find((h) => intent(h) === "target") ?? under.find((h) => intent(h) === "piece") ?? under[0];
    } else found = ray.intersectObjects(ctx.pickables, false)[0];
    return found ? (found.object.userData.pick as { kind: string; [k: string]: unknown }) : null;
  };
  const toNdc = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  let hovered: BookPick | null = null;
  const hover = (next: BookPick | null) => {
    if (next?.anchor === hovered?.anchor) return;
    hovered?.hover(false);
    next?.hover(true);
    hovered = next;
  };

  /* ----- the little tip that points at a book ----- */
  let tipEl: HTMLElement | null = null;
  let tipBook: { slug: string; point: () => THREE.Vector3 } | null = null;
  let tour = -1;
  let tourAt = 3;
  const tip = (time: number) => {
    if (hovered) tourAt = time + 6;
    else if (time >= tourAt && journal.stops.length) {
      tour = (tour + 1) % journal.stops.length;
      tourAt = time + 10; // long enough to type the line out and read it
    }
    const book = focused || tween ? null : (hovered ?? journal.stops[tour] ?? null);
    if (book?.slug !== tipBook?.slug) events.onTip?.(book?.slug ?? null);
    tipBook = book;
    if (!tipEl) return;
    if (!book) { tipEl.style.visibility = "hidden"; return; }
    const p = book.point().project(camera);
    const x = ((p.x + 1) / 2) * size.x;
    tipEl.style.visibility = "visible";
    tipEl.style.transform = `translate(${x.toFixed(1)}px, ${(((1 - p.y) / 2) * size.y).toFixed(1)}px)`;
    // slide the bubble sideways as much as it takes to stay inside the frame
    const width = tipEl.querySelector<HTMLElement>(".mkb-bubble")?.offsetWidth ?? 0;
    tipEl.style.setProperty("--tip-shift", `${Math.max(8 - x, Math.min(22, size.x - 8 - x - width)).toFixed(0)}px`);
  };
  let down: { x: number; y: number; t: number } | null = null;
  const onDown = (e: PointerEvent) => { finishIntro(); interacted = true; down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e: PointerEvent) => {
    const d = down;
    down = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 600 || tween) return;
    toNdc(e);
    const p = hit();
    if (!p) return;
    if (p.kind === "lamp") events.onLamp?.((p.toggle as () => boolean)());
    else if (p.kind === "hirono") (p.hop as () => void)();
    else if (p.kind === "smiski") wiggle(ctx, p.target as THREE.Object3D);
    else if (p.kind === "book") { hover(null); events.onBook?.(p.slug as string); }
    else if (p.kind === "chess") {
      if (!focused) focusBoard();
      else chess.api.click(p.square as Square);
    }
  };
  let hoverQueued = false;
  const onMove = (e: PointerEvent) => {
    if (e.buttons || hoverQueued || e.pointerType === "touch") return;
    hoverQueued = true;
    requestAnimationFrame(() => {
      hoverQueued = false;
      toNdc(e);
      const p = hit();
      hover(p?.kind === "book" ? (p as unknown as BookPick) : null);
      canvas.style.cursor = p ? "pointer" : "grab";
    });
  };
  const onLeave = () => hover(null);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.style.cursor = "grab";

  chess.api.onState = (ui) => { if (focused) seatPlayer(); events.onChess?.(ui); };

  /* ----- loop: only while visible ----- */
  let inView = true;
  let paused = false; // the open magazine covers the shelf, so drawing it would only slow the page turns
  const io = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }, { rootMargin: "120px" });
  io.observe(host);
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();
  const start = performance.now();
  let prev = start;
  renderer.setAnimationLoop((nowMs) => {
    if (paused || !inView || document.hidden) { prev = nowMs; return; }
    const dt = Math.min((nowMs - prev) / 1000, 0.1);
    prev = nowMs;
    const time = (nowMs - start) / 1000;
    if (tween) {
      const t = Math.min((performance.now() - tween.t0) / tween.dur, 1);
      const e = easeInOut(t);
      camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
      controls.target.lerpVectors(tween.fromTarget, tween.toTarget, e);
      if (t >= 1) { const done = tween.done; tween = null; done(); }
    }
    controls.update();
    kit.tick(dt, time);
    tip(time);
    composer.render();
  });

  kit.setDark(startDark);
  const cancelIntro = whenReady(playIntro);

  if (process.env.NODE_ENV !== "production") {
    (window as unknown as { __shelf?: unknown }).__shelf = { chess: chess.api, lamp, camera, controls, scene, clock: shelfClockDebug, focusBoard, exitFocus };
  }

  return {
    setDark: (dark: boolean) => kit.setDark(dark),
    chess: chess.api,
    focusBoard,
    exitFocus,
    isFocused: () => focused,
    lamp,
    /** Hand over the element the scene should keep beside the tipped book. */
    setTip: (element: HTMLElement | null) => { tipEl = element; },
    setPaused: (value: boolean) => { paused = value; },
    dispose() {
      disposed = true;
      cancelIntro();
      renderer.setAnimationLoop(null);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("wheel", gate);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      controls.dispose();
      disposers.forEach((d) => d());
      disposeTree(scene);
      disposeTree(playScene);
      composer.dispose();
      bloom.dispose();
      target.dispose();
      env.dispose();
      renderer.dispose();
      canvas.remove();
      if ((window as unknown as { __shelf?: unknown }).__shelf) delete (window as unknown as { __shelf?: unknown }).__shelf;
    },
  };
}

export type ShelfScene = ReturnType<typeof createShelfScene>;
