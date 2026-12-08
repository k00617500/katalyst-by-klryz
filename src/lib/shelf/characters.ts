import * as THREE from "three";
import { canvasTexture, easeOut, mesh, rng, shadowed, std, type Ctx } from "./kit";

/* ===================================================================== SMISKI ===== */

export type SmiskiPose = "stand" | "push" | "sit" | "peek";

/**
 * Smiski are pale yellow-green. In the light they are just that; in the dark the whole figure glows (emissive material, which the bloom pass
 * picks up, plus a green point light where it matters). The big ball shares the same material.
 */
export function createSmiskiKit(ctx: Ctx) {
  const body = new THREE.MeshPhysicalMaterial({ color: "#e3f0bc", roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.8, sheenColor: new THREE.Color("#f7ffe0"), emissive: "#c9f58a", emissiveIntensity: 0.05 });
  const face = std("#33503a", 0.35);
  const lights: THREE.PointLight[] = [];
  ctx.onTheme((dark) => {
    body.color.set(dark ? "#86d87a" : "#e3f0bc");
    body.emissive.set(dark ? "#43f04f" : "#c9f58a");
    body.emissiveIntensity = dark ? 0.55 : 0.05;
    for (const l of lights) l.visible = dark;
  });

  const dot = new THREE.SphereGeometry(0.24, 12, 10);
  const capsule = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 6, 12);
  const limb = (g: THREE.Group, from: [number, number, number], to: [number, number, number], r: number) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const m = mesh(capsule(r, a.distanceTo(b)), body);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    g.add(m);
  };

  function make(pose: SmiskiPose, options: { light?: boolean } = {}) {
    const g = new THREE.Group();
    const headY = pose === "peek" ? 2.9 : pose === "sit" ? 6.6 : 8.1;
    const head = mesh(new THREE.SphereGeometry(3.1, 32, 24), body, [0, headY, 0]);
    head.scale.set(1.05, 0.94, 1);
    g.add(head);
    // two dot eyes and a small, slightly worried mouth
    for (const sx of [-1, 1]) {
      const eye = mesh(dot, face, [sx * 1.15, headY - 0.05, 2.9]);
      eye.scale.set(1, 1.15, 0.6);
      eye.castShadow = false;
      g.add(eye);
    }
    const mouth = mesh(new THREE.TorusGeometry(0.34, 0.07, 6, 12, Math.PI * 0.8), face, [0, headY - 1.15, 2.88]);
    mouth.rotation.z = Math.PI * 0.1;
    mouth.castShadow = false;
    g.add(mouth);

    if (pose === "peek") {
      for (const sx of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.85, 14, 10), body, [sx * 2.5, 0.7, 1.7]));
    } else if (pose === "sit") {
      const torso = mesh(new THREE.SphereGeometry(1, 24, 18), body, [0, 2.7, 0]);
      torso.scale.set(2.0, 2.4, 1.8);
      g.add(torso);
      for (const sx of [-1, 1]) {
        limb(g, [sx * 1.0, 1.1, 0.5], [sx * 1.4, 0.9, 3.6], 0.8);
        limb(g, [sx * 1.7, 3.8, 0.2], [sx * 1.5, 1.8, 2.4], 0.58);
      }
    } else {
      const torso = mesh(new THREE.SphereGeometry(1, 24, 18), body, [0, 3.9, 0]);
      torso.scale.set(1.95, 2.55, 1.7);
      g.add(torso);
      for (const sx of [-1, 1]) limb(g, [sx * 0.95, 2.6, 0], [sx * 1.1, 0.8, 0.15], 0.82);
      if (pose === "push") {
        limb(g, [1.5, 5.1, 0.2], [3.9, 5.9, 0.4], 0.58);
        limb(g, [-1.4, 5.0, 0.4], [0.6, 4.4, 2.1], 0.55);
      } else {
        for (const sx of [-1, 1]) limb(g, [sx * 1.6, 5.1, 0], [sx * 2.5, 2.9, 0.3], 0.58);
      }
    }
    if (options.light) {
      const light = new THREE.PointLight("#6dff72", 12, 40, 1.6);
      light.position.set(0, headY, 5);
      light.visible = ctx.dark;
      lights.push(light);
      g.add(light);
    }
    ctx.pick(g, { kind: "smiski", target: g });
    return g;
  }
  return { make, body, face };
}

/** A wiggle when a figure is clicked. */
export function wiggle(_ctx: Ctx, target: THREE.Object3D) {
  if (target.userData.wiggling) return;
  target.userData.wiggling = true;
  const start = performance.now();
  const baseZ = target.rotation.z;
  const baseY = target.position.y;
  const step = () => {
    const t = (performance.now() - start) / 700;
    if (t >= 1) { target.rotation.z = baseZ; target.position.y = baseY; target.userData.wiggling = false; return; }
    target.rotation.z = baseZ + Math.sin(t * Math.PI * 6) * 0.16 * (1 - t);
    target.position.y = baseY + Math.sin(t * Math.PI) * 1.6;
    requestAnimationFrame(step);
  };
  step();
}

/* ======================================================== BIG BALL + SMISKI ===== */

/** The big round friend with two dot eyes and a little frown, and a Smiski leaning against it (keychain clip and strap included). */
export function buildGlowBall(ctx: Ctx, smiski: ReturnType<typeof createSmiskiKit>, x: number, y: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const R = 8.4;
  const ball = mesh(new THREE.SphereGeometry(R, 56, 40), smiski.body, [4.5, R, 0]);
  group.add(ball);
  const onBall = (dx: number, dy: number) => new THREE.Vector3(4.5 + dx, R + dy, Math.sqrt(R * R - dx * dx - dy * dy) - 0.05);
  for (const sx of [-1, 1]) {
    const p = onBall(sx * 3.0, 1.5);
    const eye = mesh(new THREE.SphereGeometry(0.72, 16, 12), smiski.face, [p.x, p.y, p.z]);
    eye.scale.set(1, 1.1, 0.55);
    eye.lookAt(eye.position.clone().add(p.clone().sub(ball.position)));
    group.add(eye, mesh(new THREE.SphereGeometry(0.17, 8, 6), std("#ffffff", 0.2), [p.x + 0.22, p.y + 0.28, p.z + 0.42]));
  }
  const mp = onBall(0, -2.0);
  const frown = mesh(new THREE.TorusGeometry(1.3, 0.24, 8, 24, Math.PI * 0.7), smiski.face, [mp.x, mp.y - 0.9, mp.z + 0.1]);
  frown.rotation.set(0.16, 0, Math.PI * 0.15);
  group.add(frown);

  const buddy = smiski.make("push");
  buddy.position.set(-6.8, 0, 2.6);
  buddy.rotation.z = -0.1;
  buddy.rotation.y = 0.18;
  group.add(buddy);
  const silver = std("#c9cdd3", 0.2, 1);
  const ring = mesh(new THREE.TorusGeometry(0.75, 0.17, 8, 20), silver, [0.4, 11.5, 0]);
  ring.rotation.y = 0.5;
  buddy.add(ring);
  const strap = new THREE.CatmullRomCurve3([new THREE.Vector3(0.1, 12.0, 0), new THREE.Vector3(-3.4, 11.0, -1), new THREE.Vector3(-5, 6, -1.5), new THREE.Vector3(-5.6, 0.3, 1)]);
  buddy.add(mesh(new THREE.TubeGeometry(strap, 30, 0.16, 6), std("#3fae7a", 0.6)));

  const glow = new THREE.PointLight("#5dff68", 0, 80, 1.5);
  glow.position.set(4.5, R + 2, R + 3);
  group.add(glow);
  ctx.onTheme((dark) => { glow.intensity = dark ? 55 : 0; });
  ctx.scene.add(group);
  ctx.pick(ball, { kind: "smiski", target: buddy });
  return group;
}

/* ================================================================== HIRONO ===== */

const HAIR = "#141214";
const SKIN = "#f6d9c4";

/** The face is painted straight onto the head sphere (front of the sphere is a quarter of the way along the texture). */
function faceTexture(bandaid: boolean) {
  return canvasTexture(1024, 512, (g) => {
    g.fillStyle = HAIR;
    g.fillRect(0, 0, 1024, 512);
    const cx = 256, cy = 262;
    g.fillStyle = SKIN;
    g.beginPath(); g.ellipse(cx, cy + 20, 178, 176, 0, 0, Math.PI * 2); g.fill();
    // ragged fringe
    g.fillStyle = HAIR;
    g.fillRect(cx - 190, 0, 380, cy - 122);
    for (const [dx, len, w] of [[-142, 82, 62], [-92, 50, 56], [-40, 40, 52], [8, 90, 58], [52, 48, 56], [100, 62, 60], [146, 92, 58]] as const) {
      g.beginPath();
      g.moveTo(cx + dx - w / 2, cy - 124);
      g.quadraticCurveTo(cx + dx - w * 0.1, cy - 124 + len * 0.5, cx + dx + w * 0.12, cy - 124 + len);
      g.quadraticCurveTo(cx + dx + w * 0.3, cy - 124 + len * 0.35, cx + dx + w / 2, cy - 124);
      g.fill();
    }
    const blush = (x: number, y: number, r: number, a: number) => {
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(232,104,92,${a})`);
      grad.addColorStop(1, "rgba(232,104,92,0)");
      g.fillStyle = grad;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    blush(cx - 108, cy + 50, 66, 0.7);
    blush(cx + 108, cy + 50, 66, 0.7);
    blush(cx, cy + 34, 22, 0.55);
    // heavy-lidded side-eye
    for (const side of [-1, 1]) {
      const ex = cx + side * 98, ey = cy + 2;
      g.save();
      g.beginPath(); g.ellipse(ex, ey + 4, 46, 27, 0, 0, Math.PI * 2); g.clip();
      g.fillStyle = "#fbf6f2"; g.fillRect(ex - 60, ey - 40, 120, 80);
      g.fillStyle = "#2c3036"; g.beginPath(); g.ellipse(ex + 14, ey + 5, 25, 26, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#07070a"; g.beginPath(); g.arc(ex + 16, ey + 7, 14, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(ex + 8, ey, 5, 0, Math.PI * 2); g.fill();
      // the lid: skin painted over the top of the eye, lower toward the nose
      g.fillStyle = "#eec3ae";
      g.beginPath(); g.moveTo(ex - 60, ey - 50); g.lineTo(ex + 60, ey - 50); g.lineTo(ex + 60, ey - 14 + (side < 0 ? 14 : -4)); g.lineTo(ex - 60, ey - 14 + (side < 0 ? -4 : 14)); g.fill();
      g.restore();
      g.strokeStyle = "#17100f"; g.lineWidth = 10; g.lineCap = "round";
      g.beginPath(); g.moveTo(ex + side * 50, ey - 17); g.lineTo(ex - side * 44, ey + (side < 0 ? -3 : -3)); g.stroke();
      g.strokeStyle = "rgba(60,30,25,.55)"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(ex + side * 44, ey - 54); g.quadraticCurveTo(ex, ey - 58, ex - side * 30, ey - 40); g.stroke();
    }
    // little frown and lip
    g.strokeStyle = "#7a2f2a"; g.lineWidth = 7; g.lineCap = "round";
    g.beginPath(); g.arc(cx, cy + 100, 20, Math.PI * 1.18, Math.PI * 1.82); g.stroke();
    g.fillStyle = "rgba(205,92,84,.7)"; g.beginPath(); g.ellipse(cx, cy + 92, 12, 5, 0, 0, Math.PI * 2); g.fill();
    // freckles
    const r = rng(8);
    g.fillStyle = "rgba(150,86,60,.55)";
    for (let i = 0; i < 46; i++) { g.beginPath(); g.arc(cx + r.range(-135, 135) * (i % 3 ? 1 : 0.3), cy + r.range(24, 64), r.range(1.4, 3), 0, Math.PI * 2); g.fill(); }
    if (bandaid) {
      g.save();
      g.translate(cx + 106, cy + 72); g.rotate(-0.55);
      g.fillStyle = "#c9945c"; g.beginPath(); g.roundRect(-46, -15, 92, 30, 15); g.fill();
      g.fillStyle = "#b37e48"; g.fillRect(-16, -13, 32, 26);
      g.restore();
    }
  });
}

function head(radius: number, bandaid: boolean) {
  const map = faceTexture(bandaid);
  // a touch of self-light so the face stays readable inside the cardboard house
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.55, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.14 });
  return mesh(new THREE.SphereGeometry(radius, 64, 48), m);
}

const coinBase = (fig: THREE.Group, radius: number) => {
  const gold = std("#b98b3b", 0.34, 1, { envMapIntensity: 1.2 });
  fig.add(mesh(new THREE.CylinderGeometry(radius, radius, 0.8, 56), gold, [0, 0.4, 0]));
  fig.add(mesh(new THREE.TorusGeometry(radius - 0.35, 0.18, 8, 56).rotateX(Math.PI / 2), std("#d8b35a", 0.3, 1), [0, 0.82, 0]));
  const r = rng(4);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    fig.add(mesh(new THREE.BoxGeometry(0.12, r.range(0.3, 0.6), 0.14), gold, [Math.cos(a) * (radius + 0.02), 0.4, Math.sin(a) * (radius + 0.02)]));
  }
};

const rod = (parent: THREE.Object3D, from: [number, number, number], to: [number, number, number], radius: number, material: THREE.Material) => {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const m = mesh(new THREE.CapsuleGeometry(radius, a.distanceTo(b), 6, 12), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  parent.add(m);
  return m;
};

/** Click to make a figure hop and spin. */
function hopper(ctx: Ctx, holder: THREE.Group, fig: THREE.Group) {
  let hop = -1;
  ctx.onTick((dt) => {
    if (hop < 0) return;
    hop += dt / 0.9;
    const t = Math.min(hop, 1);
    fig.position.y = Math.sin(t * Math.PI) * 3.5;
    fig.rotation.y = easeOut(t) * Math.PI * 2;
    if (hop >= 1) { hop = -1; fig.position.y = 0; fig.rotation.y = 0; }
  });
  ctx.pick(holder, { kind: "hirono", hop: () => { if (hop < 0) hop = 0; } });
}

const kraft = (base: string) =>
  canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const r = rng(21);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(120,80,40,${r.range(0.03, 0.14)})`; g.fillRect(r.range(0, w), r.range(0, h), r.range(1, 14), r.range(1, 2.5)); }
  });

/** HIRONO with the cardboard-house head: red tank top, teal-striped shorts, one red boxing glove, a bandaged wrist, on a coin. */
export function buildHirono(ctx: Ctx, x: number, y: number, z: number) {
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  const fig = new THREE.Group();
  holder.add(fig);

  const skin = std(SKIN, 0.55);
  const red = std("#cf2a27", 0.62);
  const stripe = canvasTexture(256, 64, (g, w, h) => {
    g.fillStyle = "#efe6d8"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#1f8190";
    for (let px = 4; px < w; px += 32) g.fillRect(px, 0, 15, h);
  });
  const shorts = std("#ffffff", 0.7, 0, { map: stripe });

  coinBase(fig, 3.5);
  for (const sx of [-1, 1]) {
    fig.add(mesh(new THREE.CylinderGeometry(0.85, 0.7, 2.2, 18), skin, [sx * 1.05, 2.1, 0]));
    const foot = mesh(new THREE.SphereGeometry(0.85, 16, 12), skin, [sx * 1.1, 1.15, 0.35]);
    foot.scale.set(1, 0.6, 1.35);
    fig.add(foot);
    fig.add(mesh(new THREE.CylinderGeometry(1.22, 1.3, 2.4, 24), shorts, [sx * 1.15, 4.1, 0]));
  }
  const waist = mesh(new THREE.CylinderGeometry(2.4, 2.45, 1.1, 32), shorts, [0, 5.55, 0]);
  waist.scale.z = 0.62;
  fig.add(waist);

  const torso = mesh(new THREE.LatheGeometry([[0, 0], [2.45, 0], [2.6, 0.9], [2.35, 2.4], [2.5, 3.1], [1.9, 3.8], [0.9, 4.1], [0, 4.1]].map(([a, b]) => new THREE.Vector2(a, b)), 32), red, [0, 5.9, 0]);
  torso.scale.z = 0.7;
  fig.add(torso);
  for (const sx of [-1, 1]) fig.add(mesh(new THREE.SphereGeometry(0.85, 16, 12), skin, [sx * 2.45, 9.0, 0]));

  // the glove hand (viewer's left)
  rod(fig, [-2.6, 8.9, 0], [-3.45, 6.7, 0.35], 0.68, skin);
  fig.add(mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.65, 20), std("#17151a", 0.5), [-3.6, 6.25, 0.45]));
  const mitt = mesh(new THREE.SphereGeometry(1.6, 28, 20), red, [-3.9, 4.8, 0.55]);
  mitt.scale.set(1, 1.15, 0.95);
  const thumb = mesh(new THREE.SphereGeometry(0.72, 18, 14), red, [-2.85, 4.75, 1.35]);
  thumb.scale.set(0.85, 1.25, 0.85);
  fig.add(mitt, thumb);
  // the bandaged arm
  rod(fig, [2.6, 8.9, 0], [3.4, 6.4, 0.2], 0.68, skin);
  rod(fig, [3.3, 6.7, 0.2], [3.62, 5.6, 0.3], 0.76, std("#f4efe6", 0.95));
  fig.add(mesh(new THREE.SphereGeometry(0.68, 14, 10), skin, [3.75, 4.95, 0.35]));

  // head, hair tufts, then the house around it
  const face = head(3.55, true);
  face.position.set(0, 12.35, -0.2);
  fig.add(face);
  const hair = std(HAIR, 0.5);
  for (const [hx, hy, tilt] of [[-1.5, 15.0, 0.5], [-0.2, 15.2, -0.15], [1.2, 15.05, -0.55]] as const) {
    const tuft = mesh(new THREE.ConeGeometry(0.75, 1.7, 10), hair, [hx, hy - 0.45, 2.75]);
    tuft.rotation.set(0.25, 0, Math.PI + tilt);
    tuft.scale.z = 0.5;
    fig.add(tuft);
  }

  const cardboard = std("#ffffff", 0.85, 0, { map: kraft("#cfa772") });
  const trim = std("#bd9360", 0.85);
  const front = new THREE.Shape();
  front.moveTo(-4.6, 0); front.lineTo(4.6, 0); front.lineTo(4.6, 5.5); front.lineTo(-4.6, 5.5); front.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-3.3, 0.55); hole.lineTo(3.3, 0.55); hole.lineTo(3.3, 3.8); hole.quadraticCurveTo(3.3, 5.0, 2.1, 5.0);
  hole.lineTo(-2.1, 5.0); hole.quadraticCurveTo(-3.3, 5.0, -3.3, 3.8); hole.closePath();
  front.holes.push(hole);
  fig.add(mesh(new THREE.ExtrudeGeometry(front, { depth: 0.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 }), cardboard, [0, 9.7, 3.15]));
  for (const sx of [-1, 1]) {
    fig.add(mesh(new THREE.BoxGeometry(0.45, 5.5, 6.8), cardboard, [sx * 4.42, 12.45, -0.2]));
    fig.add(mesh(new THREE.BoxGeometry(0.35, 1.5, 0.7), trim, [sx * 4.75, sx > 0 ? 13.6 : 11.5, 2.6]));
  }
  fig.add(mesh(new THREE.BoxGeometry(9.2, 5.5, 0.45), cardboard, [0, 12.45, -3.6]));

  const roof = new THREE.Shape();
  roof.moveTo(-5.35, 0); roof.lineTo(5.35, 0); roof.lineTo(3.3, 4.5); roof.lineTo(-3.3, 4.5); roof.closePath();
  fig.add(mesh(new THREE.ExtrudeGeometry(roof, { depth: 7.8, bevelEnabled: true, bevelSize: 0.18, bevelThickness: 0.18, bevelSegments: 2 }), std("#ffffff", 0.82, 0, { map: kraft("#d3ac77") }), [0, 15.3, -3.9]));
  fig.add(mesh(new THREE.BoxGeometry(11.1, 0.4, 8.5), trim, [0, 15.25, 0]));
  fig.add(mesh(new THREE.BoxGeometry(1.1, 1.4, 1.1), trim, [3.9, 19.2, -1]));

  // round window with a cross
  const frame = std("#c59a64", 0.8);
  fig.add(mesh(new THREE.CircleGeometry(1.0, 32), std("#3a2616", 0.9), [0, 18.1, 4.12]));
  fig.add(mesh(new THREE.TorusGeometry(1.05, 0.2, 10, 32), frame, [0, 18.1, 4.18]));
  fig.add(mesh(new THREE.BoxGeometry(2.0, 0.2, 0.18), frame, [0, 18.1, 4.22]));
  fig.add(mesh(new THREE.BoxGeometry(0.2, 2.0, 0.18), frame, [0, 18.1, 4.22]));
  // lettering and tape patches on the roof
  const decal = canvasTexture(428, 180, (g) => {
    g.fillStyle = "#1d140d";
    g.font = "800 30px 'Segoe Print', 'Comic Sans MS', cursive";
    g.textAlign = "center";
    ["H", "O", "M", "E"].forEach((c, i) => g.fillText(c, 312 + i * 4, 48 + i * 34));
    g.fillText("✕", 96, 128);
    g.fillStyle = "#c4814e";
    g.save(); g.translate(104, 22); g.rotate(-0.4); g.fillRect(-30, -14, 60, 28); g.restore();
    g.save(); g.translate(392, 150); g.rotate(0.35); g.fillRect(-14, -26, 28, 52); g.restore();
  });
  const letters = new THREE.Mesh(new THREE.PlaneGeometry(10.7, 4.5), new THREE.MeshStandardMaterial({ map: decal, transparent: true, roughness: 0.8, depthWrite: false }));
  letters.position.set(0, 17.55, 4.1);
  fig.add(letters);

  shadowed(holder);
  letters.castShadow = false;
  hopper(ctx, holder, fig);
  ctx.scene.add(holder);
  return holder;
}

/** HIRONO in black: shaggy hair, a feathered cape with a name tag, boots, and a bat-wing umbrella over one shoulder. */
export function buildHironoCrow(ctx: Ctx, x: number, y: number, z: number) {
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  const fig = new THREE.Group();
  holder.add(fig);
  const skin = std(SKIN, 0.55);
  const black = std("#17161a", 0.45);
  const matte = std("#1b1a1f", 0.62);
  const r = rng(61);

  for (const sx of [-1, 1]) {
    fig.add(mesh(new THREE.CylinderGeometry(0.95, 0.9, 2.1, 18), black, [sx * 1.2, 1.15, 0]));
    const toe = mesh(new THREE.SphereGeometry(1.0, 16, 12), black, [sx * 1.25, 0.65, 0.45]);
    toe.scale.set(1.05, 0.65, 1.35);
    fig.add(toe, mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.4, 14), skin, [sx * 1.2, 2.8, 0]));
  }
  const dress = mesh(new THREE.CylinderGeometry(1.9, 2.8, 5.0, 28), matte, [0, 5.9, 0]);
  dress.scale.z = 0.75;
  fig.add(dress);
  const spike = new THREE.ConeGeometry(0.62, 1.1, 8);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const hem = mesh(spike, matte, [Math.cos(a) * 2.45, 3.1, Math.sin(a) * 1.82]);
    hem.rotation.x = Math.PI;
    fig.add(hem);
  }
  // feathers: three overlapping rows around the shoulders
  const leaf = new THREE.Shape();
  leaf.moveTo(0, 0.2); leaf.bezierCurveTo(1.05, -0.2, 0.8, -1.7, 0, -2.3); leaf.bezierCurveTo(-0.8, -1.7, -1.05, -0.2, 0, 0.2);
  const feather = new THREE.ExtrudeGeometry(leaf, { depth: 0.14, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 });
  [[9.8, 1.55, 11, 0.8], [9.1, 2.35, 14, 0.9], [8.2, 2.85, 16, 1]].forEach(([fy, radius, count, size], row) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + row * 0.5) / count) * Math.PI * 2;
      const f = mesh(feather, row % 2 ? matte : black, [Math.cos(a) * radius, fy, Math.sin(a) * radius * 0.8]);
      f.rotation.order = "YXZ";
      f.rotation.set(-0.42, Math.PI / 2 - a, r.range(-0.12, 0.12));
      f.scale.setScalar(size);
      fig.add(f);
    }
  });
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.55), std("#ffffff", 0.6, 0, {
    map: canvasTexture(176, 124, (g, w, h) => {
      g.fillStyle = "#f6f2ea"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#c3282d"; g.font = "700 56px 'Courier New', monospace"; g.textAlign = "center"; g.fillText("0427", w / 2, 66);
      g.fillStyle = "#222"; g.font = "700 20px 'Courier New', monospace"; g.fillText("Hirono Level 6", w / 2, 104);
    }),
  }));
  tag.position.set(0.1, 7.2, 2.95);
  tag.rotation.x = -0.18;
  fig.add(tag);

  // arms
  rod(fig, [-2.3, 8.6, 0.2], [-3.15, 5.6, 0.5], 0.62, skin);
  fig.add(mesh(new THREE.SphereGeometry(0.72, 14, 10), skin, [-3.25, 5.0, 0.55]));
  rod(fig, [2.3, 8.7, 0.4], [3.5, 8.1, 2.4], 0.6, skin);
  fig.add(mesh(new THREE.SphereGeometry(0.75, 14, 10), skin, [3.65, 8.1, 2.7]));

  // head and shaggy hair
  const headY = 14.2, headR = 4.4;
  const face = head(headR, false);
  face.position.set(0, headY, 0);
  fig.add(face);
  const cap = mesh(new THREE.SphereGeometry(headR + 0.35, 40, 24, 0, Math.PI * 2, 0, 1.15), black, [0, headY, -0.25]);
  cap.rotation.x = -0.18;
  fig.add(cap);
  const tuftGeo = new THREE.ConeGeometry(1.05, 3.0, 8);
  const up = new THREE.Vector3(0, 1, 0);
  const tuft = (theta: number, phi: number, size: number) => {
    const n = new THREE.Vector3(Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi));
    const down = new THREE.Vector3(0, -1, 0).addScaledVector(n, n.y).normalize().addScaledVector(n, 0.22).normalize();
    const t = mesh(tuftGeo, black);
    t.position.set(0, headY, 0).addScaledVector(n, headR + 0.2).addScaledVector(down, 0.7);
    t.quaternion.setFromUnitVectors(up, down);
    t.scale.set(size, size, size * 0.55);
    fig.add(t);
  };
  for (const [theta, count] of [[0.35, 7], [0.75, 12], [1.2, 16], [1.7, 16]] as const) {
    for (let i = 0; i < count; i++) {
      const phi = (i / count) * Math.PI * 2 + r.range(-0.15, 0.15) + theta;
      const toFront = Math.atan2(Math.sin(phi), Math.cos(phi)); // 0 = facing the viewer
      if (theta > 1.0 && Math.abs(toFront) < 1.15) continue;   // leave the face clear
      tuft(theta + r.range(-0.1, 0.1), phi, r.range(0.85, 1.15));
    }
  }
  for (let i = -3; i <= 3; i++) tuft(0.8 + Math.abs(i) * 0.04 + r.range(-0.08, 0.08), i * 0.3, r.range(0.65, 0.85));

  // bat-wing umbrella
  const hand = new THREE.Vector3(3.65, 8.1, 2.7);
  const crown = new THREE.Vector3(5.6, 16.2, -4.6);
  const axis = crown.clone().sub(hand).normalize();
  const points: number[] = [];
  const ribs = 8;
  const edge = (k: number, radius: number, drop: number) => [Math.cos((k / ribs) * Math.PI * 2) * radius, -drop, Math.sin((k / ribs) * Math.PI * 2) * radius];
  for (let k = 0; k < ribs; k++) {
    const a = edge(k, 7.6, 3.4), m = edge(k + 0.5, 5.4, 2.3), b = edge(k + 1, 7.6, 3.4);
    points.push(0, 0, 0, ...m, ...a, 0, 0, 0, ...b, ...m);
  }
  const canopyGeo = new THREE.BufferGeometry();
  canopyGeo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  canopyGeo.computeVertexNormals();
  const canopy = mesh(canopyGeo, std("#141318", 0.35, 0.1, { side: THREE.DoubleSide, flatShading: true }));
  canopy.position.copy(crown);
  canopy.quaternion.setFromUnitVectors(up, axis);
  fig.add(canopy);
  const brass = std("#9a7a45", 0.35, 0.9);
  rod(fig, [hand.x - axis.x * 2, hand.y - axis.y * 2, hand.z - axis.z * 2], [crown.x + axis.x * 0.8, crown.y + axis.y * 0.8, crown.z + axis.z * 0.8], 0.22, brass);
  const hook = mesh(new THREE.TorusGeometry(0.8, 0.24, 8, 18, Math.PI * 1.25), black, [hand.x - axis.x * 2 + 0.75, hand.y - axis.y * 2 - 0.2, hand.z - axis.z * 2]);
  hook.rotation.z = Math.PI;
  fig.add(hook);

  fig.scale.setScalar(0.96);
  shadowed(holder);
  hopper(ctx, holder, fig);
  ctx.scene.add(holder);
  return holder;
}

/* ============================================================== DONUT LAMP ===== */

/** A smooth frosted-amber donut lamp. Click to switch it; the brightness can be dialled. */
export function buildDonutLamp(ctx: Ctx, x: number, y: number, z: number) {
  const R = 7.4;
  const tube = 5.2;
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const centre = R + tube + 0.1;

  // the glow is stronger toward the inner face of the ring, like light diffusing through glass
  const gradient = canvasTexture(8, 256, (g, w, h) => {
    const grad = g.createLinearGradient(0, h, 0, 0); // bottom of the canvas = outer edge of the ring
    grad.addColorStop(0, "#c24a00");
    grad.addColorStop(0.2, "#ff8a12");
    grad.addColorStop(0.36, "#ffd873");
    grad.addColorStop(0.46, "#fff0b8");
    grad.addColorStop(0.6, "#ff9d1f");
    grad.addColorStop(1, "#c24a00");
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  const glass = new THREE.MeshPhysicalMaterial({ color: "#d96c10", roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, emissive: "#ffffff", emissiveMap: gradient, emissiveIntensity: 0 });
  group.add(mesh(new THREE.TorusGeometry(R, tube, 64, 128), glass, [0, centre, 0]));

  const light = new THREE.PointLight("#ffa545", 0, 190, 1.35);
  light.position.set(0, centre, 9);
  const wash = new THREE.PointLight("#ff9a35", 0, 120, 1.3); // the halo on the wall behind
  wash.position.set(0, centre, -13);
  group.add(light, wash);

  // an invisible disc filling the hole, so tapping the middle works too
  const holeHit = new THREE.Mesh(new THREE.CircleGeometry(R, 24), new THREE.MeshBasicMaterial({ visible: false }));
  holeHit.position.set(0, centre, 0);
  group.add(holeHit);

  const state = { on: true, brightness: 1, level: 0 };
  ctx.onTick((dt) => {
    const target = state.on ? state.brightness : 0;
    state.level += (target - state.level) * Math.min(1, dt * 7);
    const l = state.level;
    light.intensity = l * (ctx.dark ? 170 : 130);
    wash.intensity = l * (ctx.dark ? 130 : 120);
    glass.emissiveIntensity = l * (ctx.dark ? 1 : 0.62);
  });
  ctx.pick(group, { kind: "lamp", toggle: () => { state.on = !state.on; return state.on; } });
  ctx.scene.add(group);
  return {
    group,
    isOn: () => state.on,
    set: (on: boolean) => { state.on = on; },
    setBrightness: (value: number) => { state.brightness = value; state.on = true; },
  };
}
