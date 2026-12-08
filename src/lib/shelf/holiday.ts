import * as THREE from "three";
import { canvasTexture, mesh, rng, std, type Ctx } from "./kit";
import { fuzz, normalMap } from "./textures";

/** Limited decor for the Christmas season (December 1 to January 6): snowballs and a plush reindeer. */

const sphere = (rx: number, ry: number, rz: number) => new THREE.SphereGeometry(1, 40, 30).scale(rx, ry, rz);

/** Soft toy fabric: a matte body wearing a few layers of pile. */
function plush(geometry: THREE.BufferGeometry, color: string, length = 0.42, repeat = 3) {
  const body = mesh(geometry, std(color, 1, 0, { envMapIntensity: 0.45 }));
  fuzz(body, { color: new THREE.Color(color).offsetHSL(0, 0, 0.05), length, layers: 4, repeat });
  return body;
}

function put(object: THREE.Object3D, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  object.position.set(x, y, z);
  object.rotation.set(rx, ry, rz);
  return object;
}

/** A sitting reindeer, about 24 units tall, facing the room. Its origin is the surface it sits on. */
function reindeer() {
  const toy = new THREE.Group();
  const coat = "#9a5f32", cream = "#ead7b8", hoof = "#3d2415";
  const gloss = new THREE.MeshPhysicalMaterial({ color: "#0d0907", roughness: 0.12, clearcoat: 1 });
  const glint = new THREE.MeshBasicMaterial({ color: "#ffffff" });

  // body and belly
  toy.add(put(plush(sphere(5.6, 6.2, 5), coat), 0, 6.4, 0));
  toy.add(put(plush(sphere(3.4, 4.2, 1.6), cream, 0.34), 0, 5.9, 4));

  for (const side of [-1, 1]) {
    // hind legs stretched out in front, soles showing
    const thigh = plush(new THREE.CapsuleGeometry(2.1, 3.6, 8, 24), coat);
    toy.add(put(thigh, side * 4.3, 2.2, 3.4, Math.PI / 2, 0, side * -0.32));
    toy.add(put(mesh(sphere(1.9, 1.9, 0.7), std(hoof, 0.8)), side * 5.4, 2.2, 7.6, 0, side * 0.32, 0));
    toy.add(put(mesh(sphere(1.1, 1.1, 0.3), std(cream, 1)), side * 5.55, 2.2, 8.15, 0, side * 0.32, 0));
    // arms resting on the belly
    const arm = plush(new THREE.CapsuleGeometry(1.45, 4.4, 8, 20), coat);
    toy.add(put(arm, side * 4.3, 7.4, 3.2, -0.62, 0, side * 0.26));
    toy.add(put(plush(sphere(1.5, 1.2, 1.5), hoof, 0.2), side * 3.9, 4.8, 4.9));
  }
  toy.add(put(plush(sphere(1.4, 1.4, 1.4), cream, 0.5), 0, 4, -5)); // tail

  const head = new THREE.Group();
  head.position.set(0, 15.6, 0.8);
  head.add(plush(sphere(5.2, 4.8, 4.7), coat));
  head.add(put(plush(sphere(3.1, 2.3, 2.5), cream, 0.3), 0, -1.7, 3.5));
  // a red velvet nose
  const nose = new THREE.MeshPhysicalMaterial({ color: "#d3121f", roughness: 0.4, clearcoat: 0.7, emissive: "#7a0008", emissiveIntensity: 0.35 });
  head.add(put(mesh(sphere(1.35, 1.1, 1.05), nose), 0, -0.8, 5.9));
  const smile = mesh(new THREE.TorusGeometry(0.95, 0.12, 8, 24, Math.PI * 0.8), std("#4a2a18", 0.9));
  head.add(put(smile, 0, -1.9, 5.95, 0, 0, Math.PI * 1.1));
  for (const side of [-1, 1]) {
    head.add(put(mesh(sphere(0.66, 0.78, 0.5), gloss), side * 1.9, 0.6, 4.4, 0, side * 0.3, 0));
    head.add(put(new THREE.Mesh(sphere(0.18, 0.18, 0.1), glint), side * 1.9 - 0.18, 0.9, 4.92));
    head.add(put(mesh(sphere(1, 0.62, 0.3), std("#e48d86", 1)), side * 3, -0.9, 3.75, 0, side * 0.6, 0));
    // floppy ears with pink insides
    const ear = new THREE.Group();
    ear.add(plush(sphere(2.5, 1.35, 0.85), coat, 0.3, 2));
    ear.add(put(mesh(sphere(1.7, 0.75, 0.3), std("#e7a39b", 1)), side * 0.2, 0, 0.82));
    head.add(put(ear, side * 6, 1.6, -0.2, 0, 0, side * 0.32));
    // felt antlers: a main beam and two tines
    const felt = std("#caa06c", 1);
    const branch = (points: [number, number, number][], radius: number) => {
      const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x * side, y, z)));
      head.add(mesh(new THREE.TubeGeometry(curve, 20, radius, 12), felt));
      head.add(put(mesh(sphere(radius, radius, radius), felt), points[points.length - 1][0] * side, points[points.length - 1][1], points[points.length - 1][2]));
    };
    branch([[2, 3.9, -0.4], [3.2, 6.4, -0.6], [4.8, 7.8, -0.4], [5.2, 9.6, -0.2]], 0.72);
    branch([[3.1, 6.2, -0.6], [2.4, 7.8, -0.2], [2.2, 8.8, 0.1]], 0.52);
    branch([[4.7, 7.7, -0.4], [6.4, 8, -0.2], [7.2, 9, 0]], 0.5);
  }
  head.rotation.set(0.06, 0, -0.07);
  toy.add(head);

  // a knitted red scarf with white stripes
  const knit = canvasTexture(256, 64, (g, w, h) => {
    g.fillStyle = "#b9101d";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#f4ede0";
    for (let x = 12; x < w; x += 64) g.fillRect(x, 0, 12, h);
    g.strokeStyle = "rgba(0,0,0,.22)";
    for (let x = 0; x < w; x += 6) for (let y = 0; y < h; y += 7) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 5); g.lineTo(x + 6, y); g.stroke(); }
  });
  knit.wrapS = knit.wrapT = THREE.RepeatWrapping;
  knit.repeat.set(3, 1);
  const wool = std("#ffffff", 1, 0, { map: knit });
  toy.add(put(mesh(new THREE.TorusGeometry(3.7, 1.05, 16, 48), wool), 0, 11.5, 0.5, Math.PI / 2 - 0.12, 0, 0));
  toy.add(put(mesh(new THREE.BoxGeometry(2.3, 5.4, 0.8), wool), 2.2, 8.6, 5.1, -0.2, 0, 0.14));
  return toy;
}

/** A packed snowball: a lumpy white ball with a frosty fuzz that catches the light. */
function snowballs(ctx: Ctx) {
  const bumps = normalMap(128, 2.6, (u, v) => Math.sin(u * 37) * Math.sin(v * 29) * 0.3 + Math.sin(u * 91 + v * 67) * 0.25);
  const snow = new THREE.MeshStandardMaterial({ color: "#f7fbff", roughness: 0.72, normalMap: bumps, emissive: "#b9d2ee", emissiveIntensity: 0.2 });
  ctx.onTheme((dark) => { snow.emissiveIntensity = dark ? 0.28 : 0.16; });
  const random = rng(251);

  const ball = (radius: number) => {
    const geometry = new THREE.SphereGeometry(radius, 36, 26);
    const position = geometry.attributes.position;
    const phase = random.range(0, 6);
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      const n = p.clone().divideScalar(radius);
      const lump = 1 + 0.05 * Math.sin(n.x * 7 + phase) * Math.sin(n.y * 6 + phase * 2) + 0.035 * Math.sin(n.z * 11 + phase * 3);
      p.multiplyScalar(lump);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    geometry.computeVertexNormals();
    const body = mesh(geometry, snow);
    fuzz(body, { color: "#ffffff", length: radius * 0.09, layers: 3, repeat: 2 });
    return body;
  };

  /** A small heap: one, two or three balls, with one more on top of three. */
  return (count: 1 | 2 | 4, radius: number) => {
    const heap = new THREE.Group();
    const spots: [number, number, number, number][] =
      count === 1 ? [[0, 1, 0, 1]]
      : count === 2 ? [[-0.9, 1, 0, 1], [0.85, 0.8, 0.5, 0.8]]
      : [[-1.02, 1, -0.2, 1], [1.02, 0.96, -0.3, 0.96], [0.06, 0.9, 1.3, 0.9], [0, 2.4, 0.2, 0.86]];
    for (const [x, y, z, scale] of spots) heap.add(put(ball(radius * scale), x * radius, y * radius, z * radius, random.range(0, 3), random.range(0, 3), 0));
    return heap;
  };
}

/** Sets the season's decor on the bookcase. `levels` are the tops of the shelf boards. */
export function buildHoliday(ctx: Ctx, parent: THREE.Object3D, { left, right, top }: { left: readonly number[]; right: readonly number[]; top: number }) {
  const toy = reindeer();
  toy.scale.setScalar(1.3);
  parent.add(put(toy, -9, top, 3, 0, 0.14, 0));

  const heap = snowballs(ctx);
  const place = (count: 1 | 2 | 4, radius: number, x: number, y: number, z: number) => parent.add(put(heap(count, radius), x, y, z));
  place(4, 2.9, -26, top, 4);
  place(2, 2.6, 21.5, top, 6);
  place(4, 1.9, -5.6, left[1], 5);
  place(2, 2, 25, right[1], 7);
  place(2, 1.8, 18.5, right[0], 8);
  place(1, 2.1, -17.5, left[3], 9);
}
