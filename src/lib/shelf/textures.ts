import * as THREE from "three";
import { canvasTexture, mesh, rng } from "./kit";

/** Procedural materials: surface relief, fabric fuzz, wood grain and soft upholstery shapes. Nothing is downloaded. */

const tiled = <T extends THREE.Texture>(texture: T) => {
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
};

/** Turns a height function over a square tile into a normal map. `u` and `v` run 0 to 1 and the result tiles. */
export function normalMap(size: number, strength: number, height: (u: number, v: number) => number) {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size);
  const data = new Uint8Array(size * size * 4);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength;
    const ny = (at(x, y - 1) - at(x, y + 1)) * strength;
    const len = Math.hypot(nx, ny, 1);
    data.set([(nx / len) * 127.5 + 127.5, (ny / len) * 127.5 + 127.5, (1 / len) * 127.5 + 127.5, 255], (y * size + x) * 4);
  }
  const texture = tiled(new THREE.DataTexture(data, size, size));
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const noise = (() => {
  const r = rng(1234);
  const table = Float32Array.from({ length: 64 * 64 }, () => r.next());
  const at = (x: number, y: number, p: number) => table[(((y % p) + p) % p) * 64 + (((x % p) + p) % p)];
  /** Smooth tileable value noise; `period` (up to 64) is how many cells span the tile. */
  return (u: number, v: number, period: number) => {
    const x = u * period, y = v * period;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const top = at(x0, y0, period) + (at(x0 + 1, y0, period) - at(x0, y0, period)) * sx;
    const bottom = at(x0, y0 + 1, period) + (at(x0 + 1, y0 + 1, period) - at(x0, y0 + 1, period)) * sx;
    return top + (bottom - top) * sy;
  };
})();

/** Short threads scattered over a canvas, for the grain of cloth and paper. */
function threads(g: CanvasRenderingContext2D, w: number, h: number, count: number, seed: number, length = 3) {
  const r = rng(seed);
  g.lineWidth = 1;
  for (let i = 0; i < count; i++) {
    g.strokeStyle = r.next() < 0.5 ? `rgba(255,255,255,${r.range(0.05, 0.2)})` : `rgba(0,0,0,${r.range(0.04, 0.16)})`;
    const x = r.range(0, w), y = r.range(0, h), a = r.range(0, Math.PI * 2);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
    g.stroke();
  }
}

/** Corduroy: soft raised wales running one way. One tile holds `wales` of them. */
export function corduroy(color: string, wales = 10) {
  const map = tiled(canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const ridge = Math.sqrt(Math.abs(Math.sin((x / w) * Math.PI * wales)));
      g.fillStyle = ridge < 0.72 ? `rgba(0,0,0,${(0.72 - ridge) * 0.7})` : `rgba(255,255,230,${(ridge - 0.72) * 0.28})`;
      g.fillRect(x, 0, 1, h);
    }
    threads(g, w, h, 22000, 5, 4);
  }));
  const bump = normalMap(256, 3.2, (u, v) => Math.sqrt(Math.abs(Math.sin(u * Math.PI * wales))) * 1.5 + noise(u, v, 64) * 0.35);
  return { map, bump };
}

/** A basket weave, for linen, book cloth and cushions. */
export const weave = (count = 32, strength = 1.6) =>
  normalMap(256, strength, (u, v) => {
    const a = Math.sin(u * Math.PI * count), b = Math.sin(v * Math.PI * count);
    return (a * b > 0 ? Math.abs(a) : Math.abs(b)) + noise(u, v, 64) * 0.45;
  });

/** Plaster or paper: a gentle uneven grain. */
export const grain = (strength = 1.2) => normalMap(256, strength, (u, v) => noise(u, v, 16) * 0.5 + noise(u, v, 64));

let fibreMap: THREE.DataTexture | null = null;
function fibres() {
  if (fibreMap) return fibreMap;
  const size = 256;
  const r = rng(88);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) data.set([0, r.next() * 255, 0, 255], i * 4);
  fibreMap = tiled(new THREE.DataTexture(data, size, size));
  fibreMap.magFilter = THREE.LinearFilter;
  fibreMap.minFilter = THREE.LinearFilter;
  fibreMap.needsUpdate = true;
  return fibreMap;
}

/**
 * Fuzz: a few see-through skins lifted off a surface, each keeping fewer fibres than the one below, so the edge looks soft.
 * Returns their materials so they can follow the theme.
 */
export function fuzz(source: THREE.Mesh, options: { color: THREE.ColorRepresentation; map?: THREE.Texture; length: number; layers?: number; repeat?: number }) {
  const { color, map, length, layers = 5, repeat = 1 } = options;
  const alpha = fibres().clone();
  alpha.repeat.set(repeat, repeat);
  alpha.needsUpdate = true;
  return Array.from({ length: layers }, (_, i) => {
    const k = (i + 1) / layers;
    const geometry = source.geometry.clone();
    const position = geometry.attributes.position, normal = geometry.attributes.normal;
    for (let v = 0; v < position.count; v++) position.setXYZ(v, position.getX(v) + normal.getX(v) * length * k, position.getY(v) + normal.getY(v) * length * k, position.getZ(v) + normal.getZ(v) * length * k);
    const material = new THREE.MeshStandardMaterial({ color, map: map ?? null, alphaMap: alpha, alphaTest: 0.42 + k * 0.4, roughness: 1, envMapIntensity: 0.5 });
    const skin = mesh(geometry, material);
    skin.castShadow = false;
    skin.userData.fuzz = true;
    source.add(skin);
    return material;
  });
}

/** Averages normals where separate faces meet, so a folded box shades like one soft piece. */
function smoothNormals(geometry: THREE.BufferGeometry) {
  geometry.computeVertexNormals();
  const position = geometry.attributes.position, normal = geometry.attributes.normal;
  const sums = new Map<string, THREE.Vector3>();
  const keys: string[] = [];
  for (let i = 0; i < position.count; i++) {
    const key = `${Math.round(position.getX(i) * 50)},${Math.round(position.getY(i) * 50)},${Math.round(position.getZ(i) * 50)}`;
    keys.push(key);
    const sum = sums.get(key) ?? new THREE.Vector3();
    sum.x += normal.getX(i); sum.y += normal.getY(i); sum.z += normal.getZ(i);
    sums.set(key, sum);
  }
  for (let i = 0; i < position.count; i++) {
    const n = sums.get(keys[i])!.clone().normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}

/**
 * An upholstered block: rounded edges and faces that swell outward by `puff`. `dent` can press into it (for button tufting).
 * Texture coordinates are in real units, `tile` units to one repeat, so fabric keeps the same scale on every piece.
 */
export function upholstery(w: number, h: number, d: number, radius: number, puff = 1, tile = 16, dent?: (p: THREE.Vector3) => void) {
  const segments = 28;
  const geometry = new THREE.BoxGeometry(w, h, d, segments, segments, segments);
  const position = geometry.attributes.position, uv = geometry.attributes.uv;
  const half = new THREE.Vector3(w / 2, h / 2, d / 2);
  const inner = new THREE.Vector3(half.x - radius, half.y - radius, half.z - radius);
  const axes = [["z", "y"], ["z", "y"], ["x", "z"], ["x", "z"], ["x", "y"], ["x", "y"]] as const;
  const perFace = (segments + 1) * (segments + 1);
  const p = new THREE.Vector3(), core = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const [a, b] = axes[Math.floor(i / perFace)];
    uv.setXY(i, p[a] / tile, p[b] / tile);
    core.copy(p).clamp(inner.clone().negate(), inner);
    const out = p.clone().sub(core).normalize();
    p.copy(core).addScaledVector(out, radius);
    const swell = (k: "x" | "y" | "z") => Math.max(0, 1 - (p[k] / half[k]) ** 2);
    p.x += out.x * puff * swell("y") * swell("z");
    p.y += out.y * puff * swell("x") * swell("z");
    p.z += out.z * puff * swell("x") * swell("y");
    dent?.(p);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  smoothNormals(geometry);
  return geometry;
}

/** A scatter cushion: two skins that meet in a pinched seam, with pointed corners. */
export function scatterCushion(w: number, h: number, depth: number) {
  const n = 32;
  const make = (side: 1 | -1) => {
    const geometry = new THREE.PlaneGeometry(2, 2, n, n);
    const position = geometry.attributes.position, uv = geometry.attributes.uv;
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i) * side, v = position.getY(i);
      const plump = Math.pow(Math.max(0, (1 - u ** 4) * (1 - v ** 4)), 0.55);
      // the middle of each edge is drawn in a little, which leaves the corners pointed
      position.setXYZ(i, u * (w / 2) * (1 - 0.07 * (1 - v * v)), v * (h / 2) * (1 - 0.09 * (1 - u * u)), side * plump * (depth / 2));
      uv.setXY(i, (u + 1) / 2, (v + 1) / 2);
    }
    geometry.computeVertexNormals();
    return geometry;
  };
  return [make(1), make(-1)];
}

/** Wood with long grain running along `u`. */
export function woodGrain(base: string, seed = 3) {
  return tiled(canvasTexture(512, 128, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const r = rng(seed);
    for (let i = 0; i < 90; i++) {
      const y = r.range(0, h), wave = r.range(1, 5), phase = r.range(0, 6);
      g.strokeStyle = r.next() < 0.65 ? `rgba(50,22,6,${r.range(0.08, 0.3)})` : `rgba(255,230,190,${r.range(0.06, 0.2)})`;
      g.lineWidth = r.range(0.6, 2.6);
      g.beginPath();
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin((x / w) * Math.PI * 4 + phase) * wave);
      g.stroke();
    }
  }));
}

/** A soft dark pool where something stands on the floor. */
export function contactShadow(w: number, d: number, opacity = 0.45) {
  const map = canvasTexture(128, 128, (g) => {
    const gradient = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    gradient.addColorStop(0, "rgba(0,0,0,1)");
    gradient.addColorStop(0.55, "rgba(0,0,0,.6)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 128, 128);
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false }));
  plane.rotation.x = -Math.PI / 2;
  return plane;
}
