import * as THREE from "three";

/** Everything the shelf modules share: the scene, the environment map, per-frame tickers, theme listeners and clickable objects. */
export type Pick = { kind: string; [key: string]: unknown };

export type Ctx = {
  scene: THREE.Scene;
  env: THREE.Texture;
  dark: boolean;
  pickables: THREE.Object3D[];
  onTheme(cb: (dark: boolean) => void): void;
  onTick(cb: (dt: number, time: number) => void): void;
  /** Make an object (and all its meshes) respond to clicks with this payload. */
  pick(object: THREE.Object3D, payload: Pick): void;
  /** Stop an object that is leaving the scene from taking clicks. */
  unpick(object: THREE.Object3D): void;
};

export function createCtx(scene: THREE.Scene, env: THREE.Texture, dark: boolean) {
  const themeCbs: ((dark: boolean) => void)[] = [];
  const tickCbs: ((dt: number, time: number) => void)[] = [];
  const ctx: Ctx = {
    scene,
    env,
    dark,
    pickables: [],
    onTheme: (cb) => { themeCbs.push(cb); cb(ctx.dark); },
    onTick: (cb) => { tickCbs.push(cb); },
    pick(object, payload) {
      object.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.pick = payload;
          ctx.pickables.push(child);
        }
      });
    },
    unpick(object) {
      const gone = new Set<THREE.Object3D>();
      object.traverse((child) => gone.add(child));
      ctx.pickables = ctx.pickables.filter((p) => !gone.has(p));
    },
  };
  return {
    ctx,
    setDark(next: boolean) { ctx.dark = next; themeCbs.forEach((cb) => cb(next)); },
    tick(dt: number, time: number) { tickCbs.forEach((cb) => cb(dt, time)); },
  };
}

/** Deterministic randomness: the arrangement looks random but is the same every visit. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min: number, max: number) => min + (max - min) * next(),
    pick: <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)],
    sign: () => (next() < 0.5 ? -1 : 1),
  };
}

export const std = (color: THREE.ColorRepresentation, roughness = 0.7, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

export function shadowed<T extends THREE.Object3D>(object: T, cast = true, receive = true): T {
  object.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
  return object;
}

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], position?: [number, number, number]) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = true;
  m.receiveShadow = true;
  if (position) m.position.set(...position);
  return m;
}

export function canvasTexture(width: number, height: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d")!;
  draw(g, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A lathe from a [radius, y] profile. */
export function lathe(profile: [number, number][], segments = 28) {
  return new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segments);
}

/** Smooth ease for tweens. */
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Free everything under an object (geometries, materials, textures). */
export function disposeTree(root: THREE.Object3D) {
  const seen = new Set<unknown>();
  root.traverse((child) => {
    const m = child as THREE.Mesh;
    if (m.geometry && !seen.has(m.geometry)) { seen.add(m.geometry); m.geometry.dispose(); }
    const materials = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const material of materials) {
      if (seen.has(material)) continue;
      seen.add(material);
      for (const value of Object.values(material)) {
        if (value && (value as THREE.Texture).isTexture && !seen.has(value)) { seen.add(value); (value as THREE.Texture).dispose(); }
      }
      material.dispose();
    }
    if ((m as unknown as THREE.InstancedMesh).isInstancedMesh) (m as unknown as THREE.InstancedMesh).dispose();
  });
}

/** Muted, aesthetic palette for books and objects. */
export const PALETTE = {
  cream: "#efe6d2",
  sand: "#d8c7a3",
  ochre: "#c8963e",
  terracotta: "#bf6a45",
  rust: "#9c4a2f",
  sage: "#8fa68a",
  olive: "#6b7550",
  forest: "#3f5a4a",
  navy: "#27374f",
  denim: "#4d6786",
  blush: "#d9a99a",
  plum: "#5d3a4a",
  ink: "#23262b",
  orange: "#e8742a",
};
