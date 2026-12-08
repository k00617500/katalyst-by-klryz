import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { canvasTexture, lathe, mesh, rng, std, type Ctx } from "./kit";
import { contactShadow, corduroy, fuzz, grain, scatterCushion, upholstery, weave, woodGrain } from "./textures";

/**
 * The red two-column bookcase and its room, in centimetres. `left` and `right` are the heights of the six boards in each column;
 * they are staggered the way the real one is.
 */
export const CASE = {
  post: 2.4,
  column: 40,
  depth: 30,
  height: 224,
  /** x of the middle of the left and right columns */
  lx: -21.2,
  rx: 21.2,
  left: [14, 48, 82, 114, 146, 180] as const,
  right: [14, 48, 82, 114, 152, 192] as const,
};

export function buildBookcase(ctx: Ctx) {
  const group = new THREE.Group();
  const timber = grain(0.5);
  timber.repeat.set(2, 14);
  // lacquered timber: a deep red under a glossy coat
  const red = new THREE.MeshPhysicalMaterial({ color: "#b3141c", roughness: 0.42, normalMap: timber, clearcoat: 0.7, clearcoatRoughness: 0.22 });
  const { post, column, depth, height, lx, rx } = CASE;
  const edge = column + post * 1.5;
  for (const x of [-(column + post), 0, column + post]) group.add(mesh(new RoundedBoxGeometry(post, height, depth, 3, 0.5), red, [x, height / 2, 0]));
  const board = new RoundedBoxGeometry(column, post, depth - 0.6, 3, 0.4);
  for (const [x, levels] of [[lx, CASE.left], [rx, CASE.right]] as const) for (const y of levels) group.add(mesh(board, red, [x, y - post / 2, 0]));
  group.add(mesh(new RoundedBoxGeometry(edge * 2 - post, post, depth, 3, 0.5), red, [0, height - post / 2, 0]));
  const foot = contactShadow(104, 44, 0.4);
  foot.position.set(0, 0.2, 0);
  group.add(foot);
  ctx.scene.add(group);
  return group;
}

/* ====================================================================== ROOM ===== */

/** An oak herringbone floor with grain on every plank. Planks are 4 units long and 1 wide; the pattern repeats every 8 units. */
function herringbone() {
  const u = 64;
  const seam = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
    g.strokeStyle = "rgba(45,22,8,.6)";
    g.lineWidth = 2;
    g.strokeRect(x, y, w, h);
  };
  const map = canvasTexture(u * 8, u * 8, (g, w) => {
    const tones = ["#a8774a", "#b88a5a", "#996a40", "#bd9263", "#a67447", "#b0804f"];
    const wrap = (v: number) => ((v % 8) + 8) % 8;
    const plank = (x: number, y: number, pw: number, ph: number) => {
      const seed = wrap(x) * 31 + wrap(y) * 7 + pw;
      const r = rng(seed);
      g.save();
      g.beginPath();
      g.rect(x * u, y * u, pw * u, ph * u);
      g.clip();
      g.fillStyle = tones[seed % tones.length];
      g.fillRect(x * u, y * u, pw * u, ph * u);
      // grain runs the length of the plank
      g.translate(x * u + (pw * u) / 2, y * u + (ph * u) / 2);
      if (ph > pw) g.rotate(Math.PI / 2);
      for (let i = 0; i < 16; i++) {
        const gy = r.range(-u / 2, u / 2), wave = r.range(1, 5), phase = r.range(0, 6);
        g.strokeStyle = r.next() < 0.7 ? `rgba(70,35,12,${r.range(0.1, 0.34)})` : `rgba(255,225,185,${r.range(0.08, 0.22)})`;
        g.lineWidth = r.range(0.6, 2.4);
        g.beginPath();
        for (let gx = -u * 2; gx <= u * 2; gx += 16) g.lineTo(gx, gy + Math.sin(gx / 38 + phase) * wave);
        g.stroke();
      }
      g.restore();
      seam(g, x * u, y * u, pw * u, ph * u);
    };
    g.fillStyle = tones[0];
    g.fillRect(0, 0, w, w);
    for (let i = -16; i <= 16; i++) for (let j = -4; j <= 4; j++) {
      const x = i + j * 4, y = i - j * 4;
      plank(x, y, 4, 1);
      plank(x + 4, y - 3, 1, 4);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.rotation = Math.PI / 4;
  map.repeat.set(14, 5);
  map.anisotropy = 12;
  return map;
}

/** The green corduroy armchair with its woven wavy cushion. */
function armchair(ctx: Ctx, parent: THREE.Object3D) {
  const chair = new THREE.Group();
  chair.position.set(126, 0, 18);
  chair.rotation.y = -0.34;
  const cloth = corduroy("#5d7330");
  const fabric = new THREE.MeshPhysicalMaterial({ map: cloth.map, normalMap: cloth.bump, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.93, sheen: 1, sheenRoughness: 0.42, sheenColor: new THREE.Color("#b9cf74") });
  const piping = std("#4c6026", 0.85);
  const nap: THREE.MeshStandardMaterial[] = [];

  const soft = (geometry: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, rz = 0) => {
    const part = mesh(geometry, fabric, [x, y, z]);
    part.rotation.set(rx, 0, rz);
    nap.push(...fuzz(part, { color: "#ffffff", map: cloth.map, length: 0.55, layers: 4, repeat: 1 }));
    chair.add(part);
    return part;
  };
  /** A sewn cord running round a rounded rectangle. */
  const cord = (to: THREE.Object3D, w: number, d: number, r: number, y: number) => {
    const points: THREE.Vector3[] = [];
    for (const [cx, cz, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const)
      for (let i = 0; i <= 8; i++) {
        const a = (from + i / 8) * (Math.PI / 2);
        points.push(new THREE.Vector3(cx * (w / 2 - r) + Math.cos(a) * r, y, cz * (d / 2 - r) + Math.sin(a) * r));
      }
    to.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true, "catmullrom", 0.1), 220, 0.42, 6, true), piping));
  };

  soft(upholstery(66, 15, 54, 5, 0.6), 0, 26, 0); // the frame under the seat
  const seat = soft(upholstery(49, 12, 47, 5.2, 2), 0, 39, 3.5);
  cord(seat, 49, 47, 5.2, 5.4);

  const buttons: [number, number][] = [[-13, 9], [13, 9], [0, -1]];
  const back = upholstery(58, 50, 14, 6.5, 2.4, 16, (p) => {
    if (p.z <= 0) return;
    // each button pulls the front of the back in, which leaves soft folds around it
    for (const [bx, by] of buttons) p.z -= 3.4 * Math.exp(-((p.x - bx) ** 2 + (p.y - by) ** 2) / 20);
  });
  const rest = soft(back, 0, 59, -21, -0.14);
  for (const [bx, by] of buttons) {
    const button = mesh(new THREE.SphereGeometry(1.5, 16, 12), piping, [bx, by, 6.4]);
    button.scale.z = 0.55;
    rest.add(button);
  }

  for (const sx of [-1, 1]) {
    soft(upholstery(12, 26, 52, 5, 0.8), sx * 30.5, 36, 0);
    const roll = soft(upholstery(15, 13, 55, 6.4, 0.7), sx * 31, 51, 0.5, 0, -sx * 0.05);
    cord(roll, 12.4, 50, 6, 0);
  }

  const timber = woodGrain("#6d3f22", 11);
  const wood = new THREE.MeshPhysicalMaterial({ map: timber, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const brass = std("#c9a052", 0.3, 1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 27, 19, sz * 21);
    leg.rotation.set(-sz * 0.17, 0, sx * 0.17);
    leg.add(mesh(new THREE.CylinderGeometry(2.5, 1.2, 17, 20), wood, [0, -8.5, 0]), mesh(new THREE.CylinderGeometry(1.25, 1.05, 2.6, 20), brass, [0, -18, 0]));
    chair.add(leg);
  }

  const waves = canvasTexture(512, 384, (g, w, h) => {
    g.fillStyle = "#e8737f"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c22a31"; g.lineWidth = 40; g.lineCap = "round";
    for (let x = 26; x < w + 60; x += 94) {
      g.beginPath();
      for (let y = -20; y <= h + 20; y += 8) g.lineTo(x + Math.sin((y / h) * Math.PI * 4) * 24, y);
      g.stroke();
    }
    const r = rng(51);
    for (let i = 0; i < 26000; i++) { g.fillStyle = r.pick(["rgba(255,225,220,.22)", "rgba(90,0,10,.2)"]); g.fillRect(r.range(0, w), r.range(0, h), 2, 3); }
  });
  const knit = weave(44, 2.4);
  knit.repeat.set(2, 1.5);
  const boucle = new THREE.MeshPhysicalMaterial({ map: waves, normalMap: knit, roughness: 0.96, sheen: 0.6, sheenColor: new THREE.Color("#ffb3b8"), sheenRoughness: 0.5 });
  const cushion = new THREE.Group();
  for (const half of scatterCushion(34, 25, 11)) {
    const skin = mesh(half, boucle);
    nap.push(...fuzz(skin, { color: "#ffffff", map: waves, length: 0.7, layers: 4, repeat: 3 }));
    cushion.add(skin);
  }
  cushion.position.set(7, 57, -7.5);
  cushion.rotation.set(-0.26, -0.1, 0.09);
  chair.add(cushion);

  const shade = contactShadow(92, 74, 0.5);
  shade.position.y = 1.3;
  chair.add(shade);
  ctx.onTheme((dark) => { for (const m of nap) m.envMapIntensity = dark ? 0.25 : 0.5; });
  parent.add(chair);
}

/** The floor lamp: a wiggly brass pole and a pleated linen shade with a red trim. */
function pleatedLamp(ctx: Ctx, parent: THREE.Object3D) {
  const lamp = new THREE.Group();
  lamp.position.set(66, 0, 2);
  const brass = std("#c79a45", 0.26, 1, { envMapIntensity: 1.2 });
  lamp.add(mesh(lathe([[0, 0], [11, 0], [11.4, 0.8], [10, 2], [4, 2.8], [1.6, 4.6], [0, 4.6]], 48), brass));
  const pole = new THREE.CatmullRomCurve3([[0, 3], [0, 48], [0, 74], [-4, 83], [3, 93], [-2, 103], [0, 112], [0, 126]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  lamp.add(mesh(new THREE.TubeGeometry(pole, 160, 0.85, 16), brass));

  // a cone whose radius zigzags into sharp knife pleats
  const folds = 56;
  const shadeGeo = new THREE.CylinderGeometry(9, 21, 22, folds * 6, 8, true);
  const p = shadeGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const turn = ((Math.atan2(p.getZ(i), p.getX(i)) / (Math.PI * 2)) * folds + folds) % 1;
    const k = 1 + (Math.abs(turn - 0.5) * 2 - 0.5) * 0.085;
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  shadeGeo.computeVertexNormals();
  const cloth = weave(48, 1.2);
  cloth.repeat.set(12, 3);
  const glow = canvasTexture(8, 128, (g, w, h) => {
    const gradient = g.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, "#8f8577");
    gradient.addColorStop(0.65, "#ffffff");
    gradient.addColorStop(1, "#d9cbb4");
    g.fillStyle = gradient;
    g.fillRect(0, 0, w, h);
  });
  const linen = std("#efe0bd", 0.9, 0, { side: THREE.DoubleSide, normalMap: cloth, emissive: "#ffc97d", emissiveMap: glow, emissiveIntensity: 0.2, flatShading: true });
  lamp.add(mesh(shadeGeo, linen, [0, 120, 0]));
  const trim = std("#b3202a", 0.75);
  lamp.add(mesh(new THREE.TorusGeometry(21.3, 0.75, 10, 120).rotateX(Math.PI / 2), trim, [0, 109, 0]));
  lamp.add(mesh(new THREE.TorusGeometry(9.25, 0.55, 10, 80).rotateX(Math.PI / 2), trim, [0, 131, 0]));
  lamp.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 7, 12), brass, [0, 134, 0]), mesh(new THREE.SphereGeometry(1.9, 20, 16), brass, [0, 138, 0]));
  const light = new THREE.PointLight("#ffbf75", 0, 220, 1.4);
  light.position.set(0, 114, 6);
  lamp.add(light);
  const shade = contactShadow(34, 34, 0.5);
  shade.position.y = 1.2;
  lamp.add(shade);
  ctx.onTheme((dark) => {
    light.intensity = dark ? 420 : 60;
    linen.emissiveIntensity = dark ? 0.8 : 0.16;
  });
  parent.add(lamp);
}

/** A tufted rug: wavy bands, a deep pile and a knotted fringe at both ends. */
function rug(ctx: Ctx, parent: THREE.Object3D, x: number, z: number, w: number, d: number) {
  const map = canvasTexture(1024, 448, (g, cw, ch) => {
    const bands = ["#e9808f", "#f2e3d0", "#e8763d", "#f2e3d0", "#d8566a", "#f0a2a6"];
    const wave = (px: number) => Math.sin((px / cw) * Math.PI * 4) * 42;
    for (let i = -4; i < 22; i++) {
      g.fillStyle = bands[((i % bands.length) + bands.length) % bands.length];
      g.beginPath();
      for (let px = 0; px <= cw; px += 12) g.lineTo(px, i * 48 + wave(px));
      for (let px = cw; px >= 0; px -= 12) g.lineTo(px, (i + 1) * 48 + wave(px) + 1);
      g.fill();
    }
    const r = rng(9);
    for (let i = 0; i < 52000; i++) { g.fillStyle = r.pick(["rgba(255,250,240,.28)", "rgba(80,30,30,.17)"]); g.fillRect(r.range(0, cw), r.range(0, ch), 2, 3); }
  });
  const pile = grain(3.5);
  pile.repeat.set(10, 4);
  const base = std("#ffffff", 1, 0, { map, normalMap: pile });
  const carpet = mesh(new THREE.BoxGeometry(w, 0.8, d), base, [x, 0.4, z]);
  carpet.castShadow = false;
  const top = mesh(new THREE.PlaneGeometry(w - 0.6, d - 0.6).rotateX(-Math.PI / 2), base, [x, 0.82, z]);
  top.castShadow = false;
  const tufts = fuzz(top, { color: "#ffffff", map, length: 1.3, layers: 6, repeat: 4 });
  parent.add(carpet, top);

  const strands = 70;
  const wool = std("#efe2cf", 1);
  const fringe = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.12, 6, 5).rotateZ(Math.PI / 2), wool, strands * 2);
  const r = rng(63);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < strands * 2; i++) {
    const side = i < strands ? -1 : 1;
    dummy.position.set(x + side * (w / 2 + 2.8), 0.35, z - d / 2 + ((i % strands) + 0.5) * (d / strands));
    dummy.rotation.set(0, r.range(-0.22, 0.22), 0);
    dummy.updateMatrix();
    fringe.setMatrixAt(i, dummy.matrix);
  }
  fringe.receiveShadow = true;
  parent.add(fringe);
  ctx.onTheme((dark) => {
    for (const m of [base, ...tufts]) m.color.set(dark ? "#9a8b88" : "#ffffff");
    wool.color.set(dark ? "#978c7e" : "#efe2cf");
  });
}

/**
 * What to paint so a colour comes out exactly as written after the renderer's tone mapping
 * (Neutral tone mapping lifts a little off every channel, by an amount set by the darkest one).
 */
export function paintFor(hex: string) {
  const color = new THREE.Color(hex);
  const low = Math.min(color.r, color.g, color.b);
  const before = low < 0.04 ? Math.sqrt(low / 6.25) : low + 0.04;
  return color.addScalar(before - low);
}

/** The wall colours asked for: burgundy by day, deep green by night. */
export const WALL = { light: "#800020", dark: "#1e3b2f" };

/** The room: a painted wall, an oak herringbone floor, a tufted rug, the pleated lamp and the corduroy chair. */
export function buildRoom(ctx: Ctx) {
  const group = new THREE.Group();
  const wallZ = -CASE.depth / 2 - 2.5;
  // flat paint (so the colour is exact) with a fine roller texture; shadows are laid over it
  const paint = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = "#fafafa"; g.fillRect(0, 0, w, h);
    const r = rng(77);
    for (let i = 0; i < 26000; i++) { g.fillStyle = r.pick(["rgba(255,255,255,.75)", "rgba(0,0,0,.05)"]); g.fillRect(r.range(0, w), r.range(0, h), 2, 2); }
  });
  paint.wrapS = paint.wrapT = THREE.RepeatWrapping;
  paint.repeat.set(7, 3.4);
  const wallMat = new THREE.MeshBasicMaterial({ map: paint });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1300, 620), wallMat);
  wall.position.set(0, 280, wallZ);
  const shadows = new THREE.ShadowMaterial({ opacity: 0.3 });
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(1300, 620), shadows);
  catcher.position.set(0, 280, wallZ + 0.15);
  catcher.receiveShadow = true;

  // the pool of light the floor lamp throws on the wall
  const halo = canvasTexture(256, 256, (g) => {
    const gradient = g.createRadialGradient(128, 128, 8, 128, 128, 128);
    gradient.addColorStop(0, "rgba(255,196,120,1)");
    gradient.addColorStop(0.45, "rgba(255,170,90,.35)");
    gradient.addColorStop(1, "rgba(255,160,80,0)");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 256, 256);
  });
  const haloMat = new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(130, 160), haloMat);
  pool.position.set(66, 116, wallZ + 0.3);

  const planks = herringbone();
  const floorMat = new THREE.MeshPhysicalMaterial({ map: planks, roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.35 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1300, 360), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, wallZ + 180);
  floor.receiveShadow = true;
  const skirting = std("#f3eee6", 0.45);
  group.add(wall, catcher, pool, floor, mesh(new THREE.BoxGeometry(1300, 10, 1.6), skirting, [0, 5, wallZ + 0.8]), mesh(new THREE.BoxGeometry(1300, 1.4, 2.4), skirting, [0, 10.4, wallZ + 1.2]));

  rug(ctx, group, 60, 62, 196, 80);
  armchair(ctx, group);
  pleatedLamp(ctx, group);

  ctx.onTheme((dark) => {
    wallMat.color.copy(paintFor(dark ? WALL.dark : WALL.light));
    shadows.opacity = dark ? 0.4 : 0.32;
    haloMat.opacity = dark ? 0.24 : 0;
    floorMat.color.set(dark ? "#7a675a" : "#ffffff");
    skirting.color.set(dark ? "#6f7068" : "#f3eee6");
  });
  ctx.scene.add(group);
  return group;
}

/* ==================================================================== PLANTS ===== */

/** One ivy leaf: heart-shaped, folded along the midrib, curling at the tip. */
function ivyLeaf() {
  const geo = new THREE.PlaneGeometry(1, 1, 8, 10);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const side = p.getX(i) * 2, t = p.getY(i) + 0.5;
    const half = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.62))), 0.8) * 1.6;
    // the two lobes reach back past the stalk
    const lobe = t < 0.25 ? -Math.abs(side) * (0.25 - t) * 2.4 : 0;
    p.setXYZ(i, side * half, t * 3.5 + lobe, Math.abs(side) * half * 0.3 - t * t * 0.8);
    uv.setXY(i, (side + 1) / 2, t);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Ivy spilling over the front of its shelf from a ribbed pink pot. */
export function trailingPlant(ctx: Ctx, x: number, y: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const glaze = new THREE.MeshPhysicalMaterial({ color: "#e993b0", roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
  group.add(mesh(ribbed(lathe([[0, 0], [5.4, 0], [7.4, 3], [8, 11], [7.4, 11.8], [6.6, 11], [0, 11]], 144), 18, 0.055), glaze));
  group.add(mesh(new THREE.CylinderGeometry(6.6, 6.6, 0.5, 32), std("#2a1d14", 1, 0, { normalMap: grain(4) }), [0, 10.9, 0]));

  const veins = canvasTexture(128, 160, (g, w, h) => {
    const base = g.createLinearGradient(0, h, 0, 0);
    base.addColorStop(0, "#cfd9b8");
    base.addColorStop(1, "#ffffff");
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const r = rng(19);
    for (let i = 0; i < 900; i++) { g.fillStyle = r.pick(["rgba(255,255,255,.2)", "rgba(20,50,10,.14)"]); g.fillRect(r.range(0, w), r.range(0, h), 3, 3); }
    g.strokeStyle = "rgba(235,245,190,.9)";
    g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, h * 0.06); g.stroke();
    g.lineWidth = 1.3;
    for (let i = 0; i < 5; i++) {
      const vy = h * (0.88 - i * 0.16);
      for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(w / 2, vy); g.quadraticCurveTo(w / 2 + sx * w * 0.2, vy - h * 0.05, w / 2 + sx * w * 0.42, vy - h * 0.14); g.stroke(); }
    }
  });
  const greens = ["#3e7a30", "#2c5f2a", "#58903c", "#4a8433"].map((color) => new THREE.MeshPhysicalMaterial({ color, map: veins, roughness: 0.46, clearcoat: 0.45, clearcoatRoughness: 0.3, side: THREE.DoubleSide }));
  const stem = std("#55702f", 0.65);
  const leafGeo = ivyLeaf();
  const r = rng(41);
  const sprig = (p: THREE.Vector3, size: number) => {
    const leaf = mesh(leafGeo, greens[Math.floor(r.next() * greens.length)], [p.x, p.y, p.z]);
    leaf.rotation.set(r.range(-0.8, 0.5), r.range(-1, 1), r.range(1.8, 4.5));
    leaf.scale.setScalar(size);
    group.add(leaf);
  };
  // the bush: short stalks arching out of the soil, a leaf at the end of each
  for (let i = 0; i < 80; i++) {
    const tip = new THREE.Vector3(r.range(-8.5, 8.5), r.range(12, 19), r.range(-6, 7.5));
    group.add(mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(tip.x * 0.3, 11, tip.z * 0.3), new THREE.Vector3(tip.x * 0.6, tip.y + 1.5, tip.z * 0.6), tip), 8, 0.14, 5), stem));
    sprig(tip, r.range(0.75, 1.15));
  }
  // the vines: out over the front edge, then straight down
  for (const [vx, drop] of [[3, 34], [8, 52], [11, 24], [-5, 18]] as const) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(vx * 0.4, 11, 3), new THREE.Vector3(vx * 0.8, 13, 12), new THREE.Vector3(vx, 3, 17), new THREE.Vector3(vx + r.range(-2, 2), -drop * 0.5, 17.5), new THREE.Vector3(vx + r.range(-2, 2), -drop, 17)]);
    group.add(mesh(new THREE.TubeGeometry(curve, 60, 0.2, 6), stem));
    const count = Math.round(drop * 0.55);
    for (let i = 0; i < count; i++) {
      const at = (i + r.next()) / count;
      // leaves get smaller toward the end of a vine
      sprig(curve.getPoint(at).add(new THREE.Vector3((i % 2 ? 1 : -1) * r.range(0.4, 1.5), r.range(-0.6, 0.6), r.range(-0.3, 0.9))), r.range(0.62, 0.92) * (1 - at * 0.35));
    }
  }
  ctx.scene.add(group);
  return group;
}

/* ===================================================================== DECOR ===== */

/** Presses vertical ribs (or scallops) into a lathed shape. */
function ribbed(geo: THREE.BufferGeometry, count: number, depth: number) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + (Math.abs(Math.sin((a * count) / 2)) - 0.5) * depth * 2;
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A glossy vase whose sides ripple from bottom to top. */
export function wavyVase(parent: THREE.Object3D, x: number, y: number, z: number, color: string, height = 15, radius = 4.6) {
  const profile: [number, number][] = [[0, 0]];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    profile.push([radius * (1 + Math.sin(t * Math.PI * 7) * 0.17), t * height]);
  }
  profile.push([radius * 0.7, height], [radius * 0.65, height - 1.4], [0, height - 1.4]);
  parent.add(mesh(lathe(profile, 40), std(color, 0.18, 0, { envMapIntensity: 1.2 }), [x, y, z]));
}

/** A domed table lamp. Returns nothing: it glows with the theme. */
export function mushroomLamp(ctx: Ctx, parent: THREE.Object3D, x: number, y: number, z: number, color: string, size = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(size);
  const shell = new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.2, emissive: color, emissiveIntensity: 0.12, side: THREE.DoubleSide });
  g.add(mesh(lathe([[0, 0], [4.6, 0], [4.4, 1], [2, 3], [1.35, 6], [1.35, 11.5], [2.2, 13], [0, 13]], 40), shell));
  g.add(mesh(new THREE.SphereGeometry(7.4, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.52), shell, [0, 12.4, 0]));
  ctx.onTheme((dark) => { shell.emissiveIntensity = dark ? 0.75 : 0.1; });
  parent.add(g);
}

export function discoBall(parent: THREE.Object3D, x: number, y: number, z: number, radius = 6.6) {
  parent.add(mesh(new THREE.SphereGeometry(radius * 0.97, 32, 24), std("#3d4148", 0.5, 1), [x, y + radius, z]));
  // hundreds of little mirrors, each very slightly out of true
  const rows = 22;
  const tile = (Math.PI * radius) / rows;
  const places: THREE.Object3D[] = [];
  const r = rng(14);
  for (let i = 0; i < rows; i++) {
    const phi = ((i + 0.5) / rows) * Math.PI;
    const around = Math.max(1, Math.floor((2 * Math.PI * radius * Math.sin(phi)) / tile));
    for (let j = 0; j < around; j++) {
      const out = new THREE.Vector3().setFromSphericalCoords(radius, phi, (j / around) * Math.PI * 2 + i * 0.3);
      const piece = new THREE.Object3D();
      piece.position.set(x + out.x, y + radius + out.y, z + out.z);
      piece.lookAt(x + out.x * 2, y + radius + out.y * 2, z + out.z * 2);
      piece.rotateX(r.range(-0.07, 0.07));
      piece.rotateY(r.range(-0.07, 0.07));
      piece.updateMatrix();
      places.push(piece);
    }
  }
  const mirrors = new THREE.InstancedMesh(new THREE.PlaneGeometry(tile * 0.86, tile * 0.86), std("#eef1f6", 0.06, 1, { envMapIntensity: 2.2 }), places.length);
  places.forEach((piece, i) => mirrors.setMatrixAt(i, piece.matrix));
  parent.add(mirrors);
}

/** A wavy-edged pink mirror. */
export function wavyMirror(parent: THREE.Object3D, x: number, y: number, z: number) {
  const outline = (rx: number, ry: number, wave: number) => {
    const shape = new THREE.Shape();
    for (let i = 0; i <= 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      // a rounded rectangle with a ripple around the rim
      const k = (1 + Math.sin(a * 14) * wave) / Math.pow(Math.pow(Math.abs(c), 6) + Math.pow(Math.abs(s), 6), 1 / 6);
      if (i === 0) shape.moveTo(c * rx * k, s * ry * k);
      else shape.lineTo(c * rx * k, s * ry * k);
    }
    return shape;
  };
  const frame = outline(7.4, 9.6, 0.055);
  frame.holes.push(outline(4.8, 6.8, 0));
  const g = new THREE.Group();
  g.position.set(x, y + 10, z);
  g.rotation.x = -0.1;
  g.add(mesh(new THREE.ExtrudeGeometry(frame, { depth: 1.2, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.35, bevelSegments: 2 }), std("#f2a0b4", 0.35)));
  g.add(mesh(new THREE.ShapeGeometry(outline(5.1, 7.1, 0)), std("#dfe6ea", 0.04, 1, { envMapIntensity: 1.2 }), [0, 0, 0.5]));
  parent.add(g);
}

/** A little blue-and-white porcelain jar. */
export function porcelainVase(parent: THREE.Object3D, x: number, y: number, z: number) {
  const map = canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = "#f5f6f8"; g.fillRect(0, 0, w, h);
    g.fillStyle = g.strokeStyle = "#2346a8"; g.lineWidth = 5;
    for (let col = 0; col < 12; col++) for (let row = 0; row < 4; row++) {
      const cx = col * (w / 12) + (row % 2) * 20, cy = 40 + row * 58;
      g.beginPath(); g.arc(cx, cy, 15, 0, Math.PI * 2); g.stroke();
      for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(cx + Math.cos(k * 1.57) * 8, cy + Math.sin(k * 1.57) * 8, 5, 3, k * 1.57, 0, Math.PI * 2); g.fill(); }
    }
    g.fillRect(0, 6, w, 7); g.fillRect(0, h - 13, w, 7);
  });
  parent.add(mesh(lathe([[0, 0], [2.6, 0], [4.4, 2.6], [4.6, 5.4], [2.4, 8.4], [1.6, 9.4], [2.3, 11], [1.8, 11], [0, 10]], 36), std("#ffffff", 0.2, 0, { map }), [x, y, z]));
}

/** A round glazed pink vase. */
export function pinkVase(parent: THREE.Object3D, x: number, y: number, z: number) {
  const glaze = new THREE.MeshPhysicalMaterial({ color: "#ef8fb0", roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
  parent.add(mesh(lathe([[0, 0], [3, 0], [5.4, 2.6], [5.8, 5], [4.4, 8], [2, 9.4], [2.4, 11], [1.8, 11], [0, 10]], 48), glaze, [x, y, z]));
}

/** A twisted red candle in a glass-and-silver holder. */
export function twistCandle(ctx: Ctx, parent: THREE.Object3D, x: number, y: number, z: number) {
  const silver = std("#d5d9de", 0.12, 1, { envMapIntensity: 1.3 });
  parent.add(mesh(lathe([[0, 0], [2.8, 0], [2.6, 0.6], [0.8, 1.4], [0.7, 4], [1.8, 5.2], [1.8, 6.2], [0, 6.2]], 28), silver, [x, y, z]));
  const wax = new THREE.CylinderGeometry(0.75, 1.15, 17, 32, 60);
  const p = wax.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)), py = p.getY(i);
    const k = 1 + Math.sin(a * 3 + py * 1.5) * 0.24;
    p.setXYZ(i, p.getX(i) * k, py, p.getZ(i) * k);
  }
  wax.computeVertexNormals();
  parent.add(mesh(wax, std("#d01f26", 0.35), [x, y + 14.6, z]));
  const flame = new THREE.MeshBasicMaterial({ color: "#ffd27a", toneMapped: false });
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), flame);
  tip.position.set(x, y + 24, z);
  tip.scale.set(1, 1.9, 1);
  parent.add(tip);
  ctx.onTheme((dark) => { tip.visible = dark; });
}

/** The glossy red knot. */
export function knot(parent: THREE.Object3D, x: number, y: number, z: number) {
  const m = mesh(new THREE.TorusKnotGeometry(3.4, 1.35, 160, 20, 2, 3), std("#d3202a", 0.16, 0, { envMapIntensity: 1.2 }), [x, y + 5.2, z]);
  m.rotation.set(0.5, 0.3, 0);
  parent.add(m);
}

export function scallopBowl(parent: THREE.Object3D, x: number, y: number, z: number) {
  const geo = ribbed(lathe([[0, 0], [2.8, 0], [3, 1.2], [5.4, 3], [6.2, 5.4], [5.6, 5.6], [4.8, 4], [0, 2.4]], 112), 14, 0.09);
  parent.add(mesh(geo, std("#e23c8e", 0.2, 0, { side: THREE.DoubleSide }), [x, y, z]));
}

/** The black-and-white checkerboard tray. Returns the height of its top. */
export function checkerTray(parent: THREE.Object3D, x: number, y: number, z: number, w = 34, d = 18) {
  const checker = (cols: number, rows: number) =>
    std("#ffffff", 0.3, 0, {
      map: canvasTexture(cols * 40, rows * 40, (g) => {
        for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) { g.fillStyle = (c + r) % 2 ? "#17161a" : "#f4f1ea"; g.fillRect(c * 40, r * 40, 40, 40); }
      }),
    });
  const front = checker(17, 2), top = checker(17, 9), side = checker(9, 2);
  parent.add(mesh(new THREE.BoxGeometry(w, 3.6, d), [side, side, top, top, front, front], [x, y + 1.8, z]));
  return y + 3.6;
}

/** A spotted cup on its saucer. */
export function spottedCup(parent: THREE.Object3D, x: number, y: number, z: number) {
  const map = canvasTexture(384, 128, (g, w, h) => {
    g.fillStyle = "#f6f3ec"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#1c1a1c";
    const r = rng(6);
    for (let i = 0; i < 70; i++) { g.beginPath(); g.ellipse(r.range(0, w), r.range(0, h), r.range(4, 11), r.range(3, 9), r.range(0, 3), 0, Math.PI * 2); g.fill(); }
  });
  const china = std("#ffffff", 0.22, 0, { map, side: THREE.DoubleSide });
  parent.add(mesh(new THREE.CylinderGeometry(5.2, 3.8, 0.8, 32), china, [x, y + 0.4, z]));
  parent.add(mesh(new THREE.CylinderGeometry(3.2, 2.4, 4.6, 32, 1, true), china, [x, y + 3.1, z]));
  parent.add(mesh(new THREE.TorusGeometry(1.5, 0.4, 8, 20), china, [x + 3.7, y + 3.2, z]));
}

/** The tall green vase with a loop handle. */
export function handledVase(parent: THREE.Object3D, x: number, y: number, z: number) {
  const green = std("#8dbb1e", 0.18, 0, { envMapIntensity: 1.2 });
  parent.add(mesh(lathe([[0, 0], [3.4, 0], [4, 2], [3, 6], [2.7, 19], [3.1, 21], [2.4, 21], [0, 19]], 32), green, [x, y, z]));
  const handle = mesh(new THREE.TorusGeometry(4, 1.15, 14, 32, Math.PI * 1.15), green, [x - 3, y + 6.6, z]);
  handle.rotation.z = Math.PI * 0.45;
  parent.add(handle);
}
