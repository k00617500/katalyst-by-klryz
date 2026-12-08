import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { PALETTE, canvasTexture, mesh, std, type Ctx } from "./kit";

/** The shelf's clock reads the visitor's own clock. `offsetDays` exists so the day flip can be tested without waiting for midnight. */
const clockState = { offsetDays: 0 };
const now = () => new Date(Date.now() + clockState.offsetDays * 86_400_000);
export const shelfClockDebug = { advanceDays: (n: number) => { clockState.offsetDays += n; } };

/* ====================================================================== CLOCK ===== */

/** A retro digital clock: 12-hour time with AM/PM, ticking every second. Redraws on an interval and again as soon as the tab becomes visible. */
export function buildClock(ctx: Ctx, x: number, y: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const body = std("#e9e0cd", 0.55);
  const W = 19, H = 9, D = 6;
  const shell = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 4, 1), body);
  shell.position.y = H / 2 + 0.6;
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);
  for (const sx of [-1, 1]) group.add(mesh(new THREE.BoxGeometry(2.4, 0.8, 4), std("#2b2e34", 0.6), [sx * 6.5, 0.4, 0]));

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 224;
  const g = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const screen = new THREE.MeshStandardMaterial({ color: "#ffffff", map: texture, emissive: "#ffffff", emissiveMap: texture, emissiveIntensity: 0.7, roughness: 0.3 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(16.4, 7.2), screen);
  face.position.set(0, H / 2 + 0.6, D / 2 + 0.02);
  group.add(face);

  let last = "";
  const draw = () => {
    const d = now();
    const h12 = d.getHours() % 12 || 12;
    const mm = String(d.getMinutes()).padStart(2, "0");
    const ss = String(d.getSeconds()).padStart(2, "0");
    const ampm = d.getHours() >= 12 ? "PM" : "AM";
    const key = `${h12}:${mm}:${ss}${ampm}`;
    if (key === last) return;
    last = key;
    g.fillStyle = "#15110d";
    g.fillRect(0, 0, 512, 224);
    g.textBaseline = "alphabetic";
    g.fillStyle = "#ff9b3d";
    g.shadowColor = "#ff7a1a";
    g.shadowBlur = 14;
    g.font = "700 142px ui-monospace, 'Courier New', monospace";
    const hours = String(h12);
    g.textAlign = "right";
    g.fillText(hours, 232 + (hours.length === 1 ? -4 : 38), 160);
    g.globalAlpha = d.getSeconds() % 2 ? 0.25 : 1; // the colon blinks
    g.textAlign = "center";
    g.fillText(":", 262, 146);
    g.globalAlpha = 1;
    g.textAlign = "left";
    g.fillText(mm, 292, 160);
    g.font = "700 38px ui-monospace, 'Courier New', monospace";
    g.textAlign = "right";
    g.fillText(ampm, 498, 52);
    g.font = "700 44px ui-monospace, 'Courier New', monospace";
    g.fillText(ss, 498, 206);
    g.shadowBlur = 0;
    texture.needsUpdate = true;
  };
  draw();
  const interval = window.setInterval(draw, 1000);
  const visible = () => { if (!document.hidden) draw(); };
  document.addEventListener("visibilitychange", visible);
  ctx.onTheme((dark) => { screen.emissiveIntensity = dark ? 1.1 : 0.55; });
  ctx.scene.add(group);
  return { group, dispose: () => { window.clearInterval(interval); document.removeEventListener("visibilitychange", visible); } };
}

/* =================================================================== CALENDAR ===== */

type DrawFace = (g: CanvasRenderingContext2D, text: string, w: number, h: number) => void;

/** A split-flap card. Changing `set()` flips the top half down to reveal the new value. */
class SplitFlap {
  readonly group = new THREE.Group();
  private text: string;
  private readonly cache = new Map<string, THREE.CanvasTexture>();
  private readonly top: THREE.MeshStandardMaterial;
  private readonly bottom: THREE.MeshStandardMaterial;
  private readonly flapFront: THREE.MeshStandardMaterial;
  private readonly flapBack: THREE.MeshStandardMaterial;
  private readonly pivot = new THREE.Group();
  private flipStart = -1;
  private pending: string | null = null;
  private readonly px: [number, number];

  constructor(private readonly w: number, private readonly h: number, private readonly draw: DrawFace, initial: string) {
    this.text = initial;
    this.px = [Math.round(w * 22) * 2, Math.round(h * 22) * 2];
    const mat = (map: THREE.Texture, side: THREE.Side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ map, roughness: 0.55, side });
    this.top = mat(this.tex(initial, "top"));
    this.bottom = mat(this.tex(initial, "bottom"));
    this.flapFront = mat(this.tex(initial, "top"));
    this.flapBack = mat(this.tex(initial, "bottom", true));
    const half = new THREE.PlaneGeometry(w, h / 2);
    const topMesh = new THREE.Mesh(half, this.top);
    topMesh.position.y = h / 4;
    const bottomMesh = new THREE.Mesh(half, this.bottom);
    bottomMesh.position.y = -h / 4;
    const front = new THREE.Mesh(half, this.flapFront);
    front.position.set(0, h / 4, 0.06);
    const back = new THREE.Mesh(half, this.flapBack);
    back.position.set(0, h / 4, -0.06);
    back.rotation.y = Math.PI;
    this.pivot.add(front, back);
    this.pivot.visible = false;
    // the holder behind the card and the hinge bar
    const holder = mesh(new THREE.BoxGeometry(w + 0.7, h + 0.7, 0.5), std("#25272c", 0.6), [0, 0, -0.45]);
    const hinge = mesh(new THREE.BoxGeometry(w + 0.7, 0.28, 0.4), std("#16171a", 0.5), [0, 0, 0.09]);
    for (const m of [topMesh, bottomMesh, front, back]) { m.castShadow = true; m.receiveShadow = true; }
    this.group.add(holder, topMesh, bottomMesh, this.pivot, hinge);
  }

  private tex(text: string, half: "top" | "bottom", rotated = false) {
    const key = `${text}|${half}|${rotated}`;
    let t = this.cache.get(key);
    if (t) return t;
    const [W, H] = this.px;
    const full = document.createElement("canvas");
    full.width = W; full.height = H;
    this.draw(full.getContext("2d")!, text, W, H);
    t = canvasTexture(W, H / 2, (g, w, h) => {
      if (rotated) { g.translate(w, h); g.rotate(Math.PI); }
      g.drawImage(full, 0, half === "top" ? 0 : H / 2, W, H / 2, 0, 0, w, h);
    });
    this.cache.set(key, t);
    return t;
  }

  private apply(map: THREE.Texture, material: THREE.MeshStandardMaterial) { material.map = map; material.needsUpdate = true; }

  set(text: string) {
    if (text === this.text && this.flipStart < 0) return;
    if (this.flipStart >= 0) { this.pending = text; return; }
    const old = this.text;
    this.text = text;
    this.apply(this.tex(text, "top"), this.top);       // the new top half appears behind the falling flap
    this.apply(this.tex(old, "bottom"), this.bottom);  // the old bottom stays until the flap lands on it
    this.apply(this.tex(old, "top"), this.flapFront);
    this.apply(this.tex(text, "bottom", true), this.flapBack);
    this.pivot.rotation.x = 0;
    this.pivot.visible = true;
    this.flipStart = performance.now();
  }

  update() {
    if (this.flipStart < 0) return;
    const t = Math.min((performance.now() - this.flipStart) / 650, 1);
    const eased = t * t * (1.6 - 0.6 * t); // gravity: slow start, quick landing
    this.pivot.rotation.x = Math.min(eased, 1) * Math.PI;
    this.flapFront.color.setScalar(1 - Math.sin(Math.min(eased, 1) * Math.PI) * 0.45);
    if (t >= 1) {
      this.apply(this.tex(this.text, "bottom"), this.bottom);
      this.pivot.visible = false;
      this.pivot.rotation.x = 0;
      this.flapFront.color.setScalar(1);
      this.flipStart = -1;
      if (this.pending !== null) { const next = this.pending; this.pending = null; this.set(next); }
    }
  }

  dispose() { this.cache.forEach((t) => t.dispose()); }
}

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

const cardBase = (g: CanvasRenderingContext2D, w: number, h: number) => {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#f7f2e6");
  grad.addColorStop(1, "#ebe4d4");
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
};

/** A desk calendar made of three split-flap cards (weekday, day, month + year) that follow the real date and flip when it changes. */
export function buildCalendar(ctx: Ctx, x: number, y: number, z: number) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.add(mesh(new THREE.BoxGeometry(28, 2.2, 8.5), std("#2b2e34", 0.55), [0, 1.1, 0]));

  const day: DrawFace = (g, text, w, h) => {
    cardBase(g, w, h);
    g.fillStyle = "#1f2226";
    g.font = `800 ${h * 0.82}px "Inter", "Helvetica Neue", Arial, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, w / 2, h * 0.54);
  };
  const weekday: DrawFace = (g, text, w, h) => {
    cardBase(g, w, h);
    g.fillStyle = "#b8412b";
    g.font = `800 ${h * 0.4}px "Inter", "Helvetica Neue", Arial, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, w / 2, h * 0.54);
  };
  const month: DrawFace = (g, text, w, h) => {
    const [m, yr] = text.split("|");
    cardBase(g, w, h);
    g.fillStyle = "#1f2226";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `800 ${h * 0.36}px "Inter", "Helvetica Neue", Arial, sans-serif`;
    g.fillText(m, w / 2, h * 0.36);
    g.fillStyle = "#6b6f76";
    g.font = `600 ${h * 0.2}px "Inter", "Helvetica Neue", Arial, sans-serif`;
    g.fillText(yr, w / 2, h * 0.68);
  };

  const d0 = now();
  const flaps = {
    weekday: new SplitFlap(6.6, 6.6, weekday, WEEKDAYS[d0.getDay()]),
    day: new SplitFlap(10, 12.4, day, String(d0.getDate())),
    month: new SplitFlap(7.6, 7.4, month, `${MONTHS[d0.getMonth()]}|${d0.getFullYear()}`),
  };
  flaps.weekday.group.position.set(-9.2, 2.2 + 0.35 + 3.3, 0.6);
  flaps.day.group.position.set(0, 2.2 + 0.35 + 6.2, 0.6);
  flaps.month.group.position.set(9.4, 2.2 + 0.35 + 3.7, 0.6);
  for (const f of Object.values(flaps)) { f.group.rotation.x = -0.06; group.add(f.group); }

  let key = "";
  const check = () => {
    const d = now();
    const next = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (next === key) return;
    key = next;
    flaps.weekday.set(WEEKDAYS[d.getDay()]);
    flaps.day.set(String(d.getDate()));
    flaps.month.set(`${MONTHS[d.getMonth()]}|${d.getFullYear()}`);
  };
  check();
  const interval = window.setInterval(check, 1000);
  const visible = () => { if (!document.hidden) check(); };
  document.addEventListener("visibilitychange", visible);
  ctx.onTick(() => { flaps.weekday.update(); flaps.day.update(); flaps.month.update(); });
  ctx.scene.add(group);
  return {
    group,
    dispose: () => { window.clearInterval(interval); document.removeEventListener("visibilitychange", visible); Object.values(flaps).forEach((f) => f.dispose()); },
  };
}

export { PALETTE };
