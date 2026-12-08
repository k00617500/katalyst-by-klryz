import * as THREE from "three";
import { PAGE_H, PAGE_W, type MagazinePage } from "./pages";

/**
 * A magazine you leaf through. The turning page is a sheet of many small strips: each row bends along its width, the
 * corner you pull leads the rest, light moves across the curve and the page throws a shadow on the one underneath.
 * Page units: a page is 1 wide, the spine is at x = 0.
 */

const H = PAGE_H / PAGE_W;
const SEG_X = 72;
const SEG_Y = 36;
const FOV = 20;
const TURN_MS = 950;

export type MagazineView = { view: number; views: number; single: boolean };
export type MagazineEvents = {
  onView?: (view: MagazineView) => void;
  onTurn?: (kind: "page" | "open" | "close") => void;
  onLink?: () => void;
};

type Leaf = { sheet: number; p: number; from: number; to: number; start: number; duration: number; held: boolean; grab: number; peek: boolean };

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
// vertex colours are linear, so a brightness is raised to match how it looks on screen
const tone = (v: number) => Math.pow(Math.max(0, v), 2.2);

export function createMagazine(host: HTMLElement, pages: MagazinePage[], events: MagazineEvents = {}) {
  const sheets = pages.length / 2;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab;";
  host.appendChild(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

  const textures = pages.map(({ canvas: page }) => {
    const texture = new THREE.CanvasTexture(page);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return texture;
  });

  const paper = (side: THREE.Side) => new THREE.MeshBasicMaterial({ vertexColors: true, side, map: textures[0], toneMapped: false });
  const colours = (geometry: THREE.BufferGeometry, size = 3) => {
    const attribute = new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * size).fill(size === 3 ? 1 : 0), size);
    geometry.setAttribute("color", attribute);
    return attribute;
  };

  /* ----- the two pages lying flat ----- */
  const flat = (side: -1 | 1) => {
    const geometry = new THREE.PlaneGeometry(1, H, 40, 1).translate(side * 0.5, 0, 0);
    const colour = colours(geometry);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const s = Math.abs(position.getX(i));
      // the paper dips into the fold
      const shade = tone(1 - 0.2 * Math.exp(-s / 0.03));
      colour.setXYZ(i, shade, shade, shade);
    }
    const mesh = new THREE.Mesh(geometry, paper(THREE.FrontSide));
    scene.add(mesh);
    return mesh;
  };
  const left = flat(-1), right = flat(1);

  /* ----- the shadow the turning page throws ----- */
  const shadow = (side: -1 | 1) => {
    const geometry = new THREE.PlaneGeometry(1, H, 40, SEG_Y).translate(side * 0.5, 0, 0.001);
    const colour = colours(geometry, 4);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, colour, side };
  };
  const shadows = [shadow(-1), shadow(1)];

  /* ----- the soft shadow under the whole magazine ----- */
  const soft = document.createElement("canvas");
  soft.width = soft.height = 256;
  const sg = soft.getContext("2d")!;
  sg.shadowColor = "rgba(0,0,0,.55)";
  sg.shadowBlur = 22;
  sg.shadowOffsetX = 512;
  sg.fillRect(-512 + 28, 28, 200, 200);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(soft), transparent: true, depthWrite: false }));
  under.position.z = -0.01;
  scene.add(under);

  /* ----- the turning page: one shape, printed on both sides ----- */
  const front = new THREE.PlaneGeometry(1, H, SEG_X, SEG_Y);
  const back = front.clone();
  back.setAttribute("position", front.attributes.position);
  const uv = back.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  const frontColour = colours(front), backColour = colours(back);
  const leafFront = new THREE.Mesh(front, paper(THREE.FrontSide));
  const leafBack = new THREE.Mesh(back, paper(THREE.BackSide));
  leafFront.frustumCulled = leafBack.frustumCulled = false;
  scene.add(leafFront, leafBack);
  const reach = { left: new Float32Array(SEG_Y + 1), right: new Float32Array(SEG_Y + 1) };

  /** Shapes the page at progress p (0 lies on the right, 1 on the left). `grab` is the height of the pulled corner. */
  const bendLeaf = (p: number, grab: number) => {
    const position = front.attributes.position;
    const lifted = Math.sin(Math.PI * p);
    for (let j = 0; j <= SEG_Y; j++) {
      const v = 1 - j / SEG_Y;
      const near = 1 - Math.abs(v - grab);
      const row = clamp(p + lifted * 0.11 * (near - 0.55));
      const curl = lifted * 1.45 * (0.4 + 0.6 * near * near);
      let x = 0, z = 0, theta = 0;
      let far = 0, wide = 0;
      for (let i = 0; i <= SEG_X; i++) {
        const s = i / SEG_X;
        if (i > 0) {
          const mid = s - 0.5 / SEG_X;
          theta = clamp(Math.PI * row + curl * (mid * mid - 0.3), 0, Math.PI);
          x += Math.cos(theta) / SEG_X;
          z += Math.sin(theta) / SEG_X;
        }
        const index = j * (SEG_X + 1) + i;
        position.setXYZ(index, x, H * (v - 0.5), z + 0.003);
        far = Math.max(far, x);
        wide = Math.max(wide, -x);
        // light from the upper left: the face turned to it brightens, the one turned away falls into shade
        const lamp = (-0.36 * Math.sin(theta) + 0.93 * Math.cos(theta)) / 0.93;
        const sheen = 0.13 * lifted * Math.exp(-(((theta - 0.62) / 0.2) ** 2));
        const fold = 1 - 0.2 * Math.exp(-s / 0.03);
        const a = tone((0.6 + 0.4 * clamp(lamp) + sheen) * fold);
        const b = tone((0.6 + 0.4 * clamp(-lamp + 0.1 * lifted) + sheen * 0.6) * fold);
        frontColour.setXYZ(index, a, a, a);
        backColour.setXYZ(index, b, b, b);
      }
      reach.right[j] = far;
      reach.left[j] = wide;
    }
    position.needsUpdate = frontColour.needsUpdate = backColour.needsUpdate = true;

    for (const { colour, side, mesh } of shadows) {
      const edge = side > 0 ? reach.right : reach.left;
      const at = mesh.geometry.attributes.position;
      for (let i = 0; i < at.count; i++) {
        const j = Math.floor(i / 41);
        const x = Math.abs(at.getX(i));
        const beyond = Math.max(0, x - edge[j]);
        colour.setXYZW(i, 0, 0, 0, (side > 0 ? 0.42 : 0.3) * Math.pow(lifted, 0.7) * Math.exp(-beyond / 0.13) * (x < 0.999 ? 1 : 0));
      }
      colour.needsUpdate = true;
    }
  };

  /* ----- where we are ----- */
  let turned = 0; // leaves lying on the left
  let page = 0; // the page in view when only one fits
  let single = false;
  let leaf: Leaf | null = null;
  let centre = 0.5;
  let centreFrom = 0.5;
  let centreAt = 0;
  let distance = 8;

  const resting = (t: number) => (t <= 0 ? 0.5 : t >= sheets ? -0.5 : 0);
  const centreTarget = () => (single ? (page % 2 === 0 ? 0.5 : -0.5) : resting(turned));
  const report = () => events.onView?.({ view: single ? page : turned, views: single ? pages.length : sheets + 1, single });

  const show = (mesh: THREE.Mesh, index: number) => {
    mesh.visible = index >= 0 && index < pages.length;
    if (mesh.visible) (mesh.material as THREE.MeshBasicMaterial).map = textures[index];
  };

  const draw = () => {
    const moving = leaf;
    const below = moving ? moving.sheet : turned;
    show(left, 2 * below - 1);
    show(right, moving ? 2 * moving.sheet + 2 : 2 * turned);
    leafFront.visible = leafBack.visible = Boolean(moving);
    if (moving) {
      show(leafFront, 2 * moving.sheet);
      show(leafBack, 2 * moving.sheet + 1);
      bendLeaf(moving.p, moving.grab);
    }
    shadows[0].mesh.visible = Boolean(moving) && left.visible;
    shadows[1].mesh.visible = Boolean(moving) && right.visible;
    // the shadow under the magazine covers whichever sides have paper
    const hasLeft = left.visible || Boolean(moving && moving.p > 0.5), hasRight = right.visible || Boolean(moving && moving.p <= 0.5);
    const from = hasLeft ? -1 : 0, to = hasRight ? 1 : 0;
    under.scale.set((to - from) * 1.28, H * 1.28, 1);
    under.position.set((from + to) / 2, -0.035, -0.01);
    camera.position.set(centre, 0, distance);
    camera.lookAt(centre, 0, 0);
    renderer.render(scene, camera);
  };

  let frame = 0;
  const tick = (now: number) => {
    frame = 0;
    let busy = false;
    const target = leaf && !single ? THREE.MathUtils.lerp(resting(leaf.sheet), resting(leaf.sheet + 1), leaf.peek ? 0 : ease(clamp(leaf.p))) : centreTarget();
    if (leaf && !single) centre = leaf.peek ? resting(turned) : target;
    else if (centre !== target) {
      const t = still ? 1 : clamp((now - centreAt) / 520);
      centre = THREE.MathUtils.lerp(centreFrom, target, ease(t));
      if (t < 1) busy = true;
      else centre = target;
    }
    if (leaf && !leaf.held) {
      const t = leaf.duration ? clamp((now - leaf.start) / leaf.duration) : 1;
      leaf.p = THREE.MathUtils.lerp(leaf.from, leaf.to, ease(t));
      if (t < 1) busy = true;
      else if (!leaf.peek) settle();
      else if (leaf.to === (leaf.sheet < turned ? 1 : 0)) leaf = null;
    }
    draw();
    if (busy) invalidate();
  };
  const invalidate = () => { frame ||= requestAnimationFrame(tick); };

  /** The turning page has landed: it joins whichever pile it fell on. */
  const settle = () => {
    if (!leaf) return;
    turned = leaf.p > 0.5 ? leaf.sheet + 1 : leaf.sheet;
    leaf = null;
    if (!single) centre = resting(turned);
    report();
    invalidate();
  };

  const slide = () => { centreFrom = centre; centreAt = performance.now(); };

  const turn = (sheet: number, from: number, to: number, grab: number) => {
    const share = Math.abs(to - from);
    leaf = { sheet, p: from, from, to, start: performance.now(), duration: still ? 0 : TURN_MS * (0.45 + 0.55 * share), held: false, grab, peek: false };
    invalidate();
  };
  const sound = (sheet: number, forward: boolean) => events.onTurn?.(forward ? (sheet === 0 ? "open" : sheet === sheets - 1 ? "close" : "page") : sheet === 0 ? "close" : "page");

  /** One step forward or back. */
  const step = (direction: 1 | -1, grab = 0.05) => {
    if (leaf && !leaf.peek) { leaf.p = leaf.to; settle(); }
    const peeked = leaf?.peek ? leaf : null;
    leaf = null;
    if (single) {
      const target = page + direction;
      if (target < 0 || target >= pages.length) return invalidate();
      slide();
      page = target;
      const wanted = Math.ceil(page / 2);
      if (wanted !== turned) {
        const sheet = Math.min(wanted, turned);
        sound(sheet, wanted > turned);
        turn(sheet, wanted > turned ? 0 : 1, wanted > turned ? 1 : 0, grab);
      }
      report();
      return invalidate();
    }
    if (direction === 1 && turned < sheets) {
      sound(turned, true);
      turn(turned, peeked?.sheet === turned ? peeked.p : 0, 1, grab);
    } else if (direction === -1 && turned > 0) {
      sound(turned - 1, false);
      turn(turned - 1, peeked?.sheet === turned - 1 ? peeked.p : 1, 0, grab);
    } else invalidate();
  };

  const go = (view: number) => {
    if (leaf && !leaf.peek) { leaf.p = leaf.to; settle(); }
    leaf = null;
    const now = single ? page : turned;
    const target = Math.round(clamp(view, 0, (single ? pages.length : sheets + 1) - 1));
    if (target === now) return;
    // jumping several views lands next to the target and turns the last page properly
    const direction = target > now ? 1 : -1;
    if (single) page = target - direction;
    else turned = target - direction;
    if (single) { turned = Math.ceil(page / 2); centre = centreTarget(); }
    else centre = resting(turned);
    step(direction as 1 | -1);
  };

  /* ----- size ----- */
  const resize = () => {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const narrow = camera.aspect < 0.95;
    if (narrow !== single) {
      single = narrow;
      leaf = null;
      if (single) page = clamp(turned === 0 ? 0 : 2 * turned - 1, 0, pages.length - 1);
      else turned = Math.ceil(page / 2);
      centre = centreTarget();
      report();
    }
    const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    distance = Math.max((H * 1.1) / 2 / t, (single ? 1.07 : 2.12) / 2 / (t * camera.aspect));
    invalidate();
  };

  /* ----- pointer: pull a page by hand ----- */
  const point = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const halfH = distance * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    return {
      x: centre + (((event.clientX - box.left) / box.width) * 2 - 1) * halfH * camera.aspect,
      y: -(((event.clientY - box.top) / box.height) * 2 - 1) * halfH,
    };
  };
  const linkUnder = (at: { x: number; y: number }) => {
    const index = at.x < 0 ? 2 * turned - 1 : 2 * turned;
    const link = pages[index]?.link;
    if (!link) return false;
    const u = (at.x < 0 ? at.x + 1 : at.x) * PAGE_W, v = (0.5 - at.y / H) * PAGE_H;
    return u >= link.x && u <= link.x + link.w && v >= link.y && v <= link.y + link.h;
  };

  let drag: { id: number; x: number; clientX: number; direction: 1 | -1; moved: boolean; last: number; speed: number; at: number; grab: number } | null = null;
  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const at = point(event);
    if (leaf && !leaf.peek) { leaf.p = leaf.to; settle(); }
    const direction: 1 | -1 = single ? (event.clientX - canvas.getBoundingClientRect().left > canvas.clientWidth * 0.4 ? 1 : -1) : at.x >= 0 ? 1 : -1;
    drag = { id: event.pointerId, x: at.x, clientX: event.clientX, direction, moved: false, last: at.x, speed: 0, at: performance.now(), grab: clamp(at.y / H + 0.5) };
    canvas.setPointerCapture(event.pointerId);
  };
  const onMove = (event: PointerEvent) => {
    const at = point(event);
    if (drag) {
      if (Math.abs(event.clientX - drag.clientX) > 6) drag.moved = true;
      if (!drag.moved || single) return;
      const sheet = drag.direction === 1 ? turned : turned - 1;
      if (sheet < 0 || sheet >= sheets) return;
      const now = performance.now();
      drag.speed = (at.x - drag.last) / Math.max(1, now - drag.at);
      drag.last = at.x;
      drag.at = now;
      const p = clamp((drag.direction === 1 ? 0 : 1) + (drag.x - at.x) / 1.75);
      leaf = { sheet, p, from: p, to: p, start: now, duration: 0, held: true, grab: drag.grab > 0.5 ? 0.92 : 0.08, peek: false };
      canvas.style.cursor = "grabbing";
      return invalidate();
    }
    if (event.pointerType === "touch" || single || still) return;
    canvas.style.cursor = linkUnder(at) ? "pointer" : "grab";
    // resting near an outer corner lifts it, so you can see it will turn
    const corner = Math.abs(at.y) > H * 0.32 && Math.abs(at.x) > 0.72 && Math.abs(at.x) < 1.04;
    const sheet = at.x > 0 ? turned : turned - 1;
    const wanted = corner && sheet >= 0 && sheet < sheets;
    if (wanted && !leaf) {
      const rest = at.x > 0 ? 0 : 1;
      leaf = { sheet, p: rest, from: rest, to: rest === 0 ? 0.085 : 0.915, start: performance.now(), duration: 260, held: false, grab: at.y > 0 ? 0.98 : 0.02, peek: true };
      invalidate();
    } else if (!wanted && leaf?.peek) lower();
  };
  const lower = () => {
    if (!leaf?.peek) return;
    const rest = leaf.sheet < turned ? 1 : 0;
    if (leaf.to === rest) return;
    leaf = { ...leaf, from: leaf.p, to: rest, start: performance.now(), duration: 220 };
    invalidate();
  };
  const onUp = (event: PointerEvent) => {
    const d = drag;
    drag = null;
    canvas.style.cursor = "grab";
    if (!d) return;
    if (single) {
      const swipe = event.clientX - d.clientX;
      return step(d.moved && Math.abs(swipe) > 40 ? (swipe < 0 ? 1 : -1) : d.direction);
    }
    if (!d.moved) {
      if (linkUnder(point(event))) return events.onLink?.();
      return step(d.direction, d.grab > 0.5 ? 0.92 : 0.08);
    }
    if (!leaf?.held) return;
    // a quick flick finishes the turn from anywhere; otherwise it falls to the nearer side
    const flick = Math.abs(d.speed) > 0.0012 ? (d.speed < 0 ? 1 : 0) : null;
    const to = flick ?? (d.direction === 1 ? (leaf.p > 0.3 ? 1 : 0) : leaf.p < 0.7 ? 0 : 1);
    if ((to === 1) === (d.direction === 1)) sound(leaf.sheet, d.direction === 1);
    turn(leaf.sheet, leaf.p, to, leaf.grab);
  };

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointerleave", lower);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  centre = centreTarget();
  report();

  return {
    next: () => step(1),
    previous: () => step(-1),
    go,
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        (mesh.material as THREE.Material | undefined)?.dispose();
      });
      (under.material as THREE.MeshBasicMaterial).map?.dispose();
      textures.forEach((texture) => texture.dispose());
      renderer.dispose();
      canvas.remove();
    },
  };
}

export type Magazine = ReturnType<typeof createMagazine>;
