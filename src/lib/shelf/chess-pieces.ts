import * as THREE from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import type { Color, PieceSymbol } from "chess.js";
import { mesh, std } from "./kit";

/** A turned Staunton set: ivory against ebony, each piece standing on moss-green felt. */

type Point = [number, number];

/** A smooth satin lacquer: one clean colour, so the shapes and squares stay easy to read. */
export function lacquer(color: string, roughness = 0.34, clearcoat = 0.6) {
  return new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat, clearcoatRoughness: 0.22, envMapIntensity: 0.85 });
}

/** Turns a [radius, height] outline into a solid, keeping the mouldings crisp and the curves smooth. */
function turned(outline: Point[], segments = 56) {
  const geometry = new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  return toCreasedNormals(geometry, Math.PI / 5);
}

/** Points along a curve from `a` to `b`, pulled toward `pull`. */
const curve = (a: Point, pull: Point, b: Point, steps = 12): Point[] =>
  new THREE.QuadraticBezierCurve(new THREE.Vector2(...a), new THREE.Vector2(...pull), new THREE.Vector2(...b)).getPoints(steps).map((p) => [p.x, p.y]);

/** The stepped foot every piece stands on. */
const foot = (r: number): Point[] => [
  [0, 0.06], [r - 0.06, 0.06], [r, 0.14], [r, 0.34], [r - 0.07, 0.42], [r - 0.16, 0.44],
  ...curve([r - 0.16, 0.44], [r - 0.02, 0.62], [r - 0.24, 0.76], 8),
  [r - 0.36, 0.8], [r - 0.34, 0.92], [r - 0.44, 0.98],
];

/** The flat disc under a head, optionally with a second thinner ring above it. */
const collar = (neck: number, y: number, wide: number, double = false): Point[] => [
  [neck, y], [wide - 0.08, y + 0.04], [wide, y + 0.13], [wide - 0.08, y + 0.22], [neck + 0.06, y + 0.28],
  ...(double ? ([[wide - 0.24, y + 0.4], [wide - 0.18, y + 0.49], [wide - 0.28, y + 0.57], [neck, y + 0.62]] as Point[]) : []),
];

const outlines = {
  pawn: (): Point[] => {
    const head: Point[] = [];
    for (let i = 0; i <= 18; i++) {
      const a = -1.1 + (i / 18) * (Math.PI / 2 + 1.1);
      head.push([Math.cos(a) * 0.74, 3.1 + Math.sin(a) * 0.74]);
    }
    return [...foot(1.12), ...curve([0.68, 0.98], [0.34, 1.4], [0.36, 2.06]), ...collar(0.38, 2.08, 0.86), ...head, [0, 3.84]];
  },
  rook: (): Point[] => [
    ...foot(1.26), ...curve([0.92, 0.98], [0.66, 1.8], [0.72, 3.0]), ...collar(0.72, 3.02, 1.02),
    [0.8, 3.42], [1.08, 3.62], [1.12, 4.02], [1.06, 4.08], [0.76, 4.08], [0.74, 3.8], [0, 3.8],
  ],
  knight: (): Point[] => [...foot(1.24), [0.92, 1.02], [1.02, 1.12], [0.96, 1.26], [0, 1.26]],
  bishop: (): Point[] => [...foot(1.22), ...curve([0.76, 0.98], [0.36, 1.8], [0.4, 3.0]), ...collar(0.42, 3.02, 0.94, true), [0, 3.66]],
  mitre: (): Point[] => [
    [0, 3.6], [0.46, 3.6], ...curve([0.46, 3.62], [1.1, 4.2], [0.62, 4.9], 22), ...curve([0.62, 4.9], [0.36, 5.3], [0.12, 5.45], 12),
    [0.2, 5.54], [0.27, 5.7], [0.2, 5.88], [0, 5.95],
  ],
  queen: (): Point[] => [
    ...foot(1.3), ...curve([0.84, 0.98], [0.4, 2.2], [0.46, 3.62]), ...collar(0.48, 3.64, 1.06, true),
    ...curve([0.52, 4.28], [0.58, 5.1], [1.08, 5.74]), [1.0, 5.84], [0.82, 5.74],
    ...curve([0.82, 5.74], [0.5, 6.18], [0.16, 6.2], 8), [0.14, 6.3], [0, 6.32],
  ],
  king: (): Point[] => [
    ...foot(1.34), ...curve([0.88, 0.98], [0.44, 2.4], [0.5, 3.92]), ...collar(0.52, 3.94, 1.1, true),
    ...curve([0.56, 4.58], [0.62, 5.3], [1.02, 5.98]), [1.06, 6.1], [0.96, 6.18],
    ...curve([0.96, 6.18], [0.7, 6.56], [0.24, 6.56], 8), [0.3, 6.68], [0.22, 6.78], [0, 6.8],
  ],
};

/** The bishop's mitre, with the slanting cut that gives it its name. */
function mitre() {
  const geometry = new THREE.LatheGeometry(outlines.mitre().map(([r, y]) => new THREE.Vector2(r, y)), 80);
  const position = geometry.attributes.position;
  const slant = new THREE.Vector3(0.72, 0.69, 0).normalize();
  const middle = new THREE.Vector3(0, 4.65, 0);
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const off = Math.abs(p.clone().sub(middle).dot(slant));
    if (off < 0.17 && p.x > -0.1 && p.y < 5.4) {
      const depth = 0.52 * (1 - off / 0.17);
      const radius = Math.hypot(p.x, p.z) || 1;
      const k = Math.max(0.2, radius - depth) / radius;
      position.setXYZ(i, p.x * k, p.y, p.z * k);
    }
  }
  return toCreasedNormals(geometry, Math.PI / 4);
}

/** A carved horse's head, looking along +x. */
function horseHead() {
  const s = new THREE.Shape();
  s.moveTo(-0.82, 1.18);
  s.bezierCurveTo(-1.22, 2.1, -1.12, 3.5, -0.58, 4.38); // the crest of the neck
  s.bezierCurveTo(-0.32, 4.78, 0.12, 4.9, 0.42, 4.66); // poll
  s.bezierCurveTo(0.76, 4.4, 0.98, 4.02, 1.46, 3.5); // face
  s.bezierCurveTo(1.72, 3.2, 1.66, 2.8, 1.34, 2.7); // muzzle
  s.lineTo(1.02, 2.68);
  s.lineTo(1.16, 2.88); // mouth
  s.bezierCurveTo(0.86, 2.9, 0.62, 2.72, 0.34, 2.82); // chin
  s.bezierCurveTo(0.02, 2.94, -0.08, 3.26, 0.02, 3.4); // jaw
  s.bezierCurveTo(0.16, 2.7, 1.04, 2.3, 0.9, 1.18); // throat and chest
  s.closePath();
  const geometry = new THREE.ExtrudeGeometry(s, { depth: 0.66, curveSegments: 32, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.34, bevelSegments: 8 });
  geometry.translate(0, 0, -0.33);
  const position = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i);
    // broad at the chest, narrow at the muzzle
    const chest = 1.2 - 0.28 * THREE.MathUtils.smoothstep(y, 1.2, 3.6);
    const muzzle = 1 - 0.3 * THREE.MathUtils.smoothstep(x, 0.5, 1.6);
    position.setZ(i, position.getZ(i) * chest * muzzle);
    uv.setXY(i, x * 0.28, y * 0.2);
  }
  return toCreasedNormals(geometry, Math.PI / 4);
}

/** The ridged mane down the back of the neck. */
function mane() {
  const s = new THREE.Shape();
  s.moveTo(-0.7, 1.5);
  const crest: Point[] = [[-1.28, 1.7], [-1.02, 2.05], [-1.4, 2.35], [-1.06, 2.68], [-1.38, 3.02], [-1.02, 3.3], [-1.26, 3.68], [-0.88, 3.9], [-1.02, 4.3], [-0.58, 4.42]];
  for (const p of crest) s.lineTo(...p);
  s.lineTo(-0.2, 4.5);
  s.bezierCurveTo(-0.8, 3.6, -0.86, 2.5, -0.7, 1.5);
  const geometry = new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.09, bevelSegments: 3 });
  geometry.translate(0, 0, -0.13);
  const uv = geometry.attributes.uv, position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) * 0.28, position.getY(i) * 0.2);
  return toCreasedNormals(geometry, Math.PI / 4);
}

/** The cross on the king, with arms that flare at the ends. */
function cross() {
  const s = new THREE.Shape();
  const pts: Point[] = [[-0.16, 0], [0.16, 0], [0.12, 0.48], [0.52, 0.4], [0.52, 0.86], [0.12, 0.78], [0.26, 1.24], [-0.26, 1.24], [-0.12, 0.78], [-0.52, 0.86], [-0.52, 0.4], [-0.12, 0.48]];
  s.moveTo(...pts[0]);
  for (const p of pts.slice(1)) s.lineTo(...p);
  s.closePath();
  const geometry = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.07, bevelSegments: 3 });
  geometry.translate(0, 0, -0.1);
  return toCreasedNormals(geometry, Math.PI / 4);
}

/** One of the rook's four battlements: a curved block of the turret wall. */
function merlon() {
  const s = new THREE.Shape();
  const half = 0.48;
  s.absarc(0, 0, 1.1, -half, half, false);
  s.absarc(0, 0, 0.76, half, -half, true);
  const geometry = new THREE.ExtrudeGeometry(s, { depth: 0.5, curveSegments: 16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 2 });
  geometry.rotateX(-Math.PI / 2);
  return toCreasedNormals(geometry, Math.PI / 4);
}

export function createPieceSet() {
  const ivory = lacquer("#e9dec4", 0.3);
  const ebony = lacquer("#17140f", 0.28, 0.85);
  const eye = std("#120b08", 0.15);
  const felt = std("#39481f", 1);
  const parts = new Map<string, THREE.BufferGeometry>();
  const part = (name: string, make: () => THREE.BufferGeometry) => {
    let geometry = parts.get(name);
    if (!geometry) parts.set(name, (geometry = make()));
    return geometry;
  };
  const NAMES: Record<PieceSymbol, "pawn" | "rook" | "knight" | "bishop" | "queen" | "king"> = { p: "pawn", r: "rook", n: "knight", b: "bishop", q: "queen", k: "king" };
  const RADIUS: Record<PieceSymbol, number> = { p: 1.12, r: 1.26, n: 1.24, b: 1.22, q: 1.3, k: 1.34 };

  return (type: PieceSymbol, color: Color) => {
    const wood = color === "w" ? ivory : ebony;
    const holder = new THREE.Group();
    const name = NAMES[type];
    holder.add(mesh(part(name, () => turned(outlines[name]())), wood));
    holder.add(mesh(part(`felt-${name}`, () => new THREE.CylinderGeometry(RADIUS[type] - 0.07, RADIUS[type] - 0.07, 0.07, 48)), felt, [0, 0.035, 0]));

    if (type === "r") {
      for (let i = 0; i < 4; i++) {
        const block = mesh(part("merlon", merlon), wood, [0, 4.06, 0]);
        block.rotation.y = (i / 4) * Math.PI * 2 + Math.PI / 4;
        holder.add(block);
      }
    } else if (type === "b") {
      holder.add(mesh(part("mitre", mitre), wood));
    } else if (type === "q") {
      // the coronet: a ring of points, each tipped with a bead
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const spike = mesh(part("spike", () => new THREE.ConeGeometry(0.2, 0.52, 16)), wood, [Math.cos(a) * 0.94, 6.02, Math.sin(a) * 0.94]);
        spike.rotation.set(Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28);
        holder.add(spike, mesh(part("bead", () => new THREE.SphereGeometry(0.14, 14, 10)), wood, [Math.cos(a) * 1.02, 6.3, Math.sin(a) * 1.02]));
      }
      holder.add(mesh(part("finial", () => new THREE.SphereGeometry(0.34, 24, 18)), wood, [0, 6.52, 0]));
    } else if (type === "k") {
      holder.add(mesh(part("cross", cross), wood, [0, 6.76, 0]));
    } else if (type === "n") {
      const head = new THREE.Group();
      head.add(mesh(part("horse", horseHead), wood), mesh(part("mane", mane), wood));
      for (const side of [-1, 1]) {
        const ear = mesh(part("ear", () => new THREE.ConeGeometry(0.17, 0.72, 14)), wood, [-0.28, 4.92, side * 0.26]);
        ear.rotation.set(side * 0.2, 0, 0.18);
        head.add(ear);
        head.add(mesh(part("eye", () => new THREE.SphereGeometry(0.12, 14, 10)), eye, [0.44, 4.04, side * 0.55]));
        const brow = mesh(part("brow", () => new THREE.TorusGeometry(0.19, 0.055, 8, 18, Math.PI)), wood, [0.44, 4.06, side * 0.53]);
        brow.rotation.z = -0.5;
        head.add(brow, mesh(part("nostril", () => new THREE.SphereGeometry(0.075, 10, 8)), eye, [1.36, 3.14, side * 0.37]));
      }
      head.rotation.y = color === "w" ? Math.PI / 4 : -Math.PI / 4;
      holder.add(head);
    }
    return holder;
  };
}
