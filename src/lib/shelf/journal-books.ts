import * as THREE from "three";
import { canvasTexture, mesh, rng, std, type Ctx } from "./kit";
import { weave } from "./textures";
import { drawCover, ensureFonts, loadImage } from "@/lib/cover-art";
import { coverColorFor, initialsOf } from "@/lib/journal-cover";
import { profile } from "@/data/profile";

/** What the shelf needs to know about a journal entry. */
export type ShelfBook = { slug: string; title: string; coverImage?: string; coverColor?: string | null };

/** A clickable book in the scene: where the tip should point, and how it slides out when hovered. */
export type BookPick = { slug: string; anchor: THREE.Object3D; point: () => THREE.Vector3; hover: (on: boolean) => void };

const INITIALS = initialsOf(profile.name);
const COVER = { w: 19.6, h: 27.2, d: 2.8 };

/** The journal's own books: covers standing face-out, rows of spines and piles lying flat. Every one of them can be clicked. */
export function createJournalShelf(ctx: Ctx, parent: THREE.Object3D) {
  let alive = true;
  // the edges of the pages: hundreds of fine lines
  const edges = (across: boolean) =>
    canvasTexture(128, 128, (g, w, h) => {
      g.fillStyle = "#efe6d0"; g.fillRect(0, 0, w, h);
      const r = rng(across ? 2 : 3);
      for (let i = 0; i < w; i += 2) {
        g.fillStyle = `rgba(120,96,60,${r.range(0.08, 0.34)})`;
        if (across) g.fillRect(i, 0, 1, h);
        else g.fillRect(0, i, w, 1);
      }
    });
  const leaves = std("#ffffff", 0.95, 0, { map: edges(true) });
  const fore = std("#ffffff", 0.95, 0, { map: edges(false) });
  // book cloth
  const cloth = weave(40, 1.1);
  cloth.repeat.set(2, 3);
  const bound = (color: THREE.ColorRepresentation) => std(color, 0.68, 0, { normalMap: cloth, normalScale: new THREE.Vector2(0.55, 0.55) });
  const BOARD = 0.42;
  const covers: THREE.MeshStandardMaterial[] = [];
  const sliders: { object: THREE.Object3D; z: number; out: number; hot: boolean }[] = [];

  ctx.onTheme((dark) => { for (const m of covers) m.emissiveIntensity = dark ? 0.16 : 0.02; });
  ctx.onTick((dt) => {
    for (const s of sliders) s.object.position.z += (s.z + (s.hot ? s.out : 0) - s.object.position.z) * Math.min(1, dt * 12);
  });

  const printed = (base: string) => {
    const material = std(base, 0.56, 0, { emissive: "#000000", normalMap: cloth, normalScale: new THREE.Vector2(0.3, 0.3) });
    material.emissiveIntensity = ctx.dark ? 0.16 : 0.02;
    covers.push(material);
    return material;
  };
  const paint = (material: THREE.MeshStandardMaterial, canvas: HTMLCanvasElement) => {
    if (!alive) return;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    material.map = map;
    material.emissiveMap = map;
    material.color.set("#ffffff");
    material.emissive.set("#ffffff");
    material.needsUpdate = true;
  };
  const clickable = (object: THREE.Object3D, slider: (typeof sliders)[number], slug: string, spot: THREE.Vector3) => {
    sliders.push(slider);
    const pick: BookPick = { slug, anchor: object, point: () => object.localToWorld(spot.clone()), hover: (on) => { slider.hot = on; } };
    ctx.pick(object, { kind: "book", ...pick });
    if (!stops.some((s) => s.slug === slug)) stops.push(pick);
  };
  /** One place per journal for the tip to visit in turn: its face-out cover when it has one. */
  const stops: BookPick[] = [];

  /** A real hardback standing spine-out: two boards, a rounded printed spine and the page block set back from the edges. */
  function hardback(t: number, h: number, d: number, spine: THREE.Material, cover: THREE.Material) {
    const book = new THREE.Group();
    const bulge = Math.min(0.9, t * 0.26);
    const boardGeo = new THREE.BoxGeometry(BOARD, h, d - bulge);
    for (const side of [-1, 1]) book.add(mesh(boardGeo, cover, [side * (t / 2 - BOARD / 2), 0, -bulge / 2]));
    const curve = new THREE.CylinderGeometry(t / 2, t / 2, h, 20, 1, true, -Math.PI / 2, Math.PI);
    curve.scale(1, 1, bulge / (t / 2));
    book.add(mesh(curve, spine, [0, 0, d / 2 - bulge]));
    const block = mesh(new THREE.BoxGeometry(t - BOARD * 2, h - 0.9, d - bulge - 0.7), [leaves, leaves, leaves, leaves, fore, fore], [0, 0, -bulge / 2 + 0.2]);
    book.add(block);
    // the striped headbands where the pages meet the spine
    for (const end of [-1, 1]) book.add(mesh(new THREE.BoxGeometry(t - BOARD * 2, 0.35, 0.5), std("#c8473c", 0.8), [0, end * (h / 2 - 0.45), d / 2 - bulge - 0.4]));
    return book;
  }

  /** A journal standing with its cover to the front. */
  function faceOut(book: ShelfBook, x: number, y: number, z: number, lean = -0.08) {
    const color = coverColorFor(book.slug, book.coverColor);
    const front = printed(color.bg);
    const binding = bound(color.tones[0]);
    const { w, h, d } = COVER;
    const body = new THREE.Group();
    // front and back boards, the rounded spine on the left, and the pages showing on the other three sides
    body.add(mesh(new THREE.BoxGeometry(w - 0.8, h, BOARD), [binding, binding, binding, binding, front, binding], [0.4, 0, d / 2 - BOARD / 2]));
    body.add(mesh(new THREE.BoxGeometry(w - 0.8, h, BOARD), binding, [0.4, 0, -d / 2 + BOARD / 2]));
    const back = new THREE.CylinderGeometry(d / 2, d / 2, h, 20, 1, true, Math.PI, Math.PI);
    back.scale(0.8 / (d / 2), 1, 1);
    body.add(mesh(back, binding, [-w / 2 + 0.8, 0, 0]));
    body.add(mesh(new THREE.BoxGeometry(w - 1.6, h - 0.9, d - BOARD * 2), [fore, fore, leaves, leaves, fore, fore], [0.1, 0, 0]));
    body.position.y = h / 2;
    const holder = new THREE.Group();
    holder.add(body);
    holder.position.set(x, y, z);
    holder.rotation.x = lean;
    parent.add(holder);
    clickable(holder, { object: holder, z, out: 4, hot: false }, book.slug, new THREE.Vector3(2, 9, d / 2));
    void (async () => {
      await ensureFonts();
      const image = book.coverImage ? await loadImage(book.coverImage) : null;
      const art = drawCover({ slug: book.slug, title: book.title }, color, 522, 725, image);
      // the pressed hinge that runs down a hardback beside its spine
      const g = art.getContext("2d")!;
      const groove = g.createLinearGradient(14, 0, 40, 0);
      groove.addColorStop(0, "rgba(255,255,255,0)");
      groove.addColorStop(0.35, "rgba(0,0,0,.28)");
      groove.addColorStop(0.7, "rgba(255,255,255,.2)");
      groove.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = groove;
      g.fillRect(14, 0, 26, art.height);
      paint(front, art);
    })();
  }

  /** Spines like the journal's list view: Courier New, the initials on the left. */
  function spineCanvas(book: ShelfBook, w: number, t: number, tone?: number) {
    const color = coverColorFor(book.slug, book.coverColor);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * 30);
    canvas.height = Math.round(t * 30);
    const g = canvas.getContext("2d")!;
    const gradient = g.createLinearGradient(0, 0, canvas.width, 0);
    color.stops.forEach((stop, i) => gradient.addColorStop(color.stops.length > 1 ? i / (color.stops.length - 1) : 0, stop));
    g.fillStyle = tone === undefined ? gradient : color.tones[tone];
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = tone === undefined ? color.onBg : color.tones[tone < 2 ? 3 : 0];
    g.textBaseline = "middle";
    g.font = `700 ${canvas.height * 0.28}px "Courier New", monospace`;
    g.fillText(INITIALS, canvas.width * 0.035, canvas.height * 0.54);
    const room = canvas.width * 0.66;
    let size = canvas.height * 0.52;
    let title = book.title.toLowerCase();
    do { g.font = `700 ${size}px "Courier New", monospace`; size -= 2; } while (g.measureText(title).width > room && size > canvas.height * 0.34);
    while (g.measureText(title).width > room && title.length > 6) title = `${title.slice(0, -2).trimEnd()}…`;
    g.textAlign = "center";
    g.fillText(title, canvas.width * 0.61, canvas.height * 0.54);
    // pressed rules near the head and foot
    g.globalAlpha = 0.65;
    for (const at of [0.008, 0.022, 0.972, 0.986]) g.fillRect(canvas.width * at, 0, Math.max(2, canvas.width * 0.006), canvas.height);
    g.globalAlpha = 1;
    return canvas;
  }

  /** Wraps a flat spine drawing the way a standing spine needs it: reading from top to bottom. */
  function turned(flat: HTMLCanvasElement) {
    const upright = document.createElement("canvas");
    upright.width = flat.height;
    upright.height = flat.width;
    const g = upright.getContext("2d")!;
    g.translate(upright.width, 0);
    g.rotate(Math.PI / 2);
    g.drawImage(flat, 0, 0);
    return upright;
  }

  /** A pile of journals lying flat, spines to the front. Returns the height of the top of the pile. */
  function pile(books: ShelfBook[], x: number, y: number, z: number, seed: number) {
    const r = rng(seed);
    let top = y;
    books.forEach((book, i) => {
      const w = 27 - i * 1.6 + r.range(-0.6, 0.6);
      const t = r.range(3.5, 4.3);
      const d = 17 - i * 0.6;
      const color = coverColorFor(book.slug, book.coverColor);
      const front = printed(color.bg);
      // a standing hardback tipped onto its side
      const slab = hardback(t, w, d, front, bound(color.tones[0]));
      slab.rotation.z = Math.PI / 2;
      const holder = new THREE.Group();
      holder.add(slab);
      const bx = x + r.range(-0.8, 0.8), bz = z + r.range(-0.4, 0.4);
      holder.position.set(bx, top + t / 2, bz);
      holder.rotation.y = r.range(-0.05, 0.05);
      parent.add(holder);
      clickable(holder, { object: holder, z: bz, out: 2.6, hot: false }, book.slug, new THREE.Vector3(0, 0, d / 2));
      void ensureFonts().then(() => paint(front, turned(spineCanvas(book, w, t))));
      top += t;
    });
    return top;
  }

  /** Journals standing side by side, spines out, the last one leaning on its neighbour. `x` is the left edge of the row. */
  function row(books: ShelfBook[], x: number, y: number, z: number, seed: number) {
    const r = rng(seed);
    let left = x;
    books.forEach((book, i) => {
      const t = r.range(3, 3.9);
      const h = r.range(21.5, 26.5);
      const color = coverColorFor(book.slug, book.coverColor);
      const tone = (i + seed) % 3;
      const front = printed(color.tones[tone]);
      const standing = hardback(t, h, 15 + r.range(-0.8, 0.4), front, bound(color.tones[tone]));
      const lean = i === books.length - 1 && books.length > 2 ? 0.14 : 0;
      const bz = z + r.range(-0.7, 0.3);
      standing.position.set(left + t / 2 + lean * h * 0.5, y + (h / 2) * Math.cos(lean) + (t / 2) * Math.sin(lean), bz);
      standing.rotation.z = lean;
      parent.add(standing);
      clickable(standing, { object: standing, z: bz, out: 3, hot: false }, book.slug, new THREE.Vector3(0, 0, 7.5));
      void ensureFonts().then(() => paint(front, turned(spineCanvas(book, h, t, tone))));
      left += t + 0.15;
    });
  }

  return { faceOut, pile, row, stops, dispose: () => { alive = false; } };
}
