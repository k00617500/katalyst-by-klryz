"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import * as THREE from "three";
import { coverColorFor, initialsOf, slugSeed, type CoverColor } from "@/lib/journal-cover";
import { type JournalBook } from "@/components/journal/book-visuals";
import { drawCover, ensureFonts, grainPass, loadImage } from "@/lib/cover-art";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { profile } from "@/data/profile";

/* ------------------------------------------------------------------ textures */

function canvas(width: number, height: number) {
  const element = document.createElement("canvas");
  element.width = Math.round(width);
  element.height = Math.round(height);
  return { element, ctx: element.getContext("2d")! };
}

function toTexture(element: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(element);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function fillColor(ctx: CanvasRenderingContext2D, color: CoverColor, w: number, h: number) {
  if (color.stops.length === 1) { ctx.fillStyle = color.stops[0]; }
  else {
    const gradient = ctx.createLinearGradient(0, 0, w, 0);
    color.stops.forEach((stop, index) => gradient.addColorStop(index / (color.stops.length - 1), stop));
    ctx.fillStyle = gradient;
  }
  ctx.fillRect(0, 0, w, h);
}

const COURIER = (s: number) => `700 ${s}px "Courier New", Courier, ui-monospace, monospace`;

let logoImage: HTMLImageElement | null = null;
const AUTHOR_INITIALS = initialsOf(profile.name);

/** The spine, drawn lengthways: author on the left, title in the middle, a little mark on the right. */
function spineCanvas(book: JournalBook, color: CoverColor, w: number, h: number) {
  const seed = slugSeed(book.slug);
  const { element, ctx } = canvas(w, h);
  fillColor(ctx, color, w, h);

  const ornament = seed % 4;
  ctx.fillStyle = color.onBg;
  ctx.strokeStyle = color.onBg;
  ctx.globalAlpha = 0.55;
  if (ornament === 1) { // foil rules
    ctx.lineWidth = Math.max(2, h * 0.025);
    for (const y of [0.2, 0.26, 0.74, 0.8]) { ctx.beginPath(); ctx.moveTo(w * 0.02, h * y); ctx.lineTo(w * 0.98, h * y); ctx.stroke(); }
  } else if (ornament === 2) { // a striped block at one end
    ctx.save(); ctx.beginPath(); ctx.rect(w * 0.015, h * 0.14, w * 0.075, h * 0.72); ctx.clip();
    ctx.lineWidth = h * 0.06;
    for (let x = -h; x < w * 0.12; x += h * 0.14) { ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(x + h, 0); ctx.stroke(); }
    ctx.restore();
  } else if (ornament === 3) { // dots
    for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.arc(w * (0.03 + i * 0.0375), h * 0.5, h * 0.035, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;

  const size = h * 0.34;
  ctx.fillStyle = color.onBg;
  ctx.textBaseline = "middle";

  ctx.font = COURIER(h * 0.2);
  ctx.textAlign = "left";
  ctx.globalAlpha = 0.9;
  ctx.fillText(AUTHOR_INITIALS, w * 0.045, h * 0.52);
  ctx.globalAlpha = 1;

  let title = book.title.toLowerCase();
  ctx.font = COURIER(size);
  ctx.textAlign = "center";
  const maxWidth = w * 0.5;
  let metrics = ctx.measureText(title).width;
  ctx.font = COURIER(Math.max(metrics > maxWidth ? size * (maxWidth / metrics) : size, h * 0.16));
  metrics = ctx.measureText(title).width;
  if (metrics > maxWidth) { while (ctx.measureText(`${title}…`).width > maxWidth && title.length > 3) title = title.slice(0, -1); title = `${title.trim()}…`; }
  ctx.fillText(title, w * 0.5, h * 0.52);

  // the Katalyst mark
  if (logoImage) {
    const side = h * 0.56, x = w * 0.955 - side, y = h * 0.52 - side / 2;
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x, y, side, side, side * 0.22); ctx.clip();
    ctx.drawImage(logoImage, x, y, side, side);
    ctx.restore();
  } else {
    ctx.strokeStyle = color.onBg; ctx.lineWidth = h * 0.045; ctx.globalAlpha = 0.9;
    const cx = w * 0.945, cy = h * 0.52, r = h * 0.17;
    ctx.beginPath(); ctx.arc(cx - r * 0.55, cy, r, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + r * 0.55, cy, r, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // the rounded, hinged look of a hardback spine
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, "rgba(0,0,0,.38)"); shade.addColorStop(0.16, "rgba(255,255,255,.1)"); shade.addColorStop(0.5, "rgba(255,255,255,.05)"); shade.addColorStop(0.84, "rgba(0,0,0,.08)"); shade.addColorStop(1, "rgba(0,0,0,.45)");
  ctx.fillStyle = shade; ctx.fillRect(0, 0, w, h);
  grainPass(ctx, w, h, 11);
  for (const y of [0.075, 0.925]) {
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(0, h * y, w, 2);
    ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(0, h * y + 2, w, 1.5);
  }
  return element;
}

/** The portrait cover turned on its side, as it lies on top of a book whose spine faces you. */
function topCover(book: JournalBook, color: CoverColor, image?: HTMLImageElement | null) {
  const cover = drawCover(book, color, 720, 1000, image);
  const { element, ctx } = canvas(1000, 720);
  ctx.translate(0, 720);
  ctx.rotate(-Math.PI / 2);
  ctx.drawImage(cover, 0, 0);
  return element;
}

function backCanvas(color: CoverColor, w: number, h: number) {
  const { element, ctx } = canvas(w, h);
  fillColor(ctx, color, w, h);
  grainPass(ctx, w, h, 9);
  return element;
}

/** The page block: cream paper with fine lines, framed by the coloured boards. */
function pagesCanvas(color: CoverColor, vertical: boolean) {
  const w = vertical ? 160 : 512, h = vertical ? 512 : 160;
  const { element, ctx } = canvas(w, h);
  fillColor(ctx, color, w, h);
  const board = (vertical ? w : h) * 0.16;
  ctx.fillStyle = "#efe7d1";
  if (vertical) ctx.fillRect(board, 0, w - board * 2, h); else ctx.fillRect(0, board, w, h - board * 2);
  ctx.fillStyle = "rgba(120,100,60,.22)";
  const span = (vertical ? w : h) - board * 2;
  for (let p = board + 3; p < board + span; p += 3) { if (vertical) ctx.fillRect(p, 0, 1, h); else ctx.fillRect(0, p, w, 1); }
  const shade = vertical ? ctx.createLinearGradient(0, 0, w, 0) : ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, "rgba(0,0,0,.3)"); shade.addColorStop(0.5, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(0,0,0,.3)");
  ctx.fillStyle = shade; ctx.fillRect(0, 0, w, h);
  grainPass(ctx, w, h, 8);
  return element;
}

function shadowTexture() {
  const { element, ctx } = canvas(128, 64);
  const gradient = ctx.createRadialGradient(64, 32, 2, 64, 32, 62);
  gradient.addColorStop(0, "rgba(0,0,0,.55)"); gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 64);
  return new THREE.CanvasTexture(element);
}

/* ------------------------------------------------------------------ scene helpers */

function createRenderer(host: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  return renderer;
}

function addLights(scene: THREE.Scene, strength = 1) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.55 * strength));
  const key = new THREE.DirectionalLight(0xffffff, 1.5 * strength);
  key.position.set(-0.6, 1, 1.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe9c8, 0.55 * strength);
  rim.position.set(1, 0.2, -0.6);
  scene.add(rim);
}

function noiseBump() {
  const { element, ctx } = canvas(256, 256);
  const image = ctx.createImageData(256, 256);
  for (let i = 0; i < image.data.length; i += 4) { const v = 90 + Math.random() * 120; image.data[i] = image.data[i + 1] = image.data[i + 2] = v; image.data[i + 3] = 255; }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(element);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(5, 5);
  return texture;
}

/** Printed board with a glossy lacquer: a clear coat that catches the room, over a fine paper grain. */
const standard = (map: THREE.Texture, roughness = 0.6, bump?: THREE.Texture, gloss = 0.5) => new THREE.MeshPhysicalMaterial({ map, roughness, metalness: 0.02, clearcoat: gloss, clearcoatRoughness: 0.32, bumpMap: bump, bumpScale: bump ? 1.4 : 0, envMapIntensity: 0.9 });

function disposeTree(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      (material as THREE.MeshPhysicalMaterial).map?.dispose();
      material.dispose();
    }
  });
}

/* ------------------------------------------------------------------ the stack of spines */

interface Entry { group: THREE.Group; box: THREE.Mesh; hover: number; born: number }

export function BookStack3D({ books, onOpen, onUnavailable }: { books: JournalBook[]; onOpen: (index: number) => void; onUnavailable: () => void }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const outerRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(onOpen);
  useEffect(() => { openRef.current = onOpen; }, [onOpen]);

  useEffect(() => {
    const host = hostRef.current;
    const outer = outerRef.current;
    const caption = captionRef.current;
    if (!host || !outer || !caption) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = createRenderer(host); } catch { onUnavailable(); return; }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const scene = new THREE.Scene();
    addLights(scene);
    const camera = new THREE.PerspectiveCamera(30, 1, 10, 20000);
    const FOV = 30;
    const STICK = 80; // the header's height: where the section pins
    const shadow = shadowTexture();
    const bump = noiseBump();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    scene.environmentIntensity = 0.45;
    room.dispose();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(9, 9);
    let entries: Entry[] = [];
    let travel = 0, visualTravel = 0, pad = 0, width = 0, height = 0, gap = 0, thickness = 0, length = 0, depth = 0, wide = false;
    let visible = true, hovered = -1, frame = 0, layoutKey = "", down: { x: number; y: number } | null = null;
    const clock = performance.now();

    const build = () => {
      entries.forEach((entry) => { scene.remove(entry.group); disposeTree(entry.group); });
      entries = books.map((book, index) => {
        const color = coverColorFor(book.slug, book.coverColor);
        const group = new THREE.Group();
        const geometry = new THREE.BoxGeometry(1, 1, 1);
        const pagesH = toTexture(pagesCanvas(color, false));
        const spineW = 1920, spineH = Math.max(16, Math.round(spineW * thickness / length) || 160); // guards a zero-width host (hidden tab) before the first layout
        const materials = [
          standard(pagesH, 0.9, bump, 0), standard(pagesH, 0.9, bump, 0),
          standard(toTexture(topCover(book, color)), 0.42, bump, 0.7),
          standard(toTexture(backCanvas(color, 256, 128)), 0.6, bump, 0.2),
          standard(toTexture(spineCanvas(book, color, spineW, spineH)), 0.5, bump, 0.5),
          standard(pagesH, 0.9, bump, 0),
        ];
        const box = new THREE.Mesh(geometry, materials);
        box.scale.set(length, thickness, depth);
        box.userData.index = index;
        group.add(box);
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadow, transparent: true, opacity: 0.5, depthWrite: false }));
        glow.scale.set(length * 1.12, thickness * 3.4, 1);
        glow.position.z = -depth / 2 - 24;
        glow.raycast = () => {};
        group.add(glow);
        scene.add(group);
        if (book.coverImage) void loadImage(book.coverImage).then((image) => {
          if (!image || !box.parent) return;
          const material = (materials[2] as THREE.MeshPhysicalMaterial);
          material.map?.dispose();
          material.map = toTexture(topCover(book, color, image));
          material.needsUpdate = true;
        });
        return { group, box, hover: 0, born: reduced ? -9999 : clock + index * 90 };
      });
    };

    const layout = () => {
      width = host.clientWidth;
      const narrow = width < 520;
      wide = width >= 860;
      length = wide ? Math.min(width * 0.46, 460) : Math.min(width * 0.88, 520);
      thickness = length * (narrow ? 0.13 : 0.082);
      depth = length * 0.72;
      gap = thickness * 2.2 + 72;
      // The section pins to the screen while you scroll: the page's scroll moves the books through it, one after another, and lets go after the last.
      height = Math.max(480, window.innerHeight - STICK);
      pad = height / 2 - gap / 2; // the first book starts in the middle of the section
      visualTravel = Math.max(0, (books.length - 1) * gap);
      travel = Math.max(visualTravel, books.length * window.innerHeight * 0.5); // scroll distance: half a screen per book
      host.style.height = `${height}px`;
      outer.style.height = `${height + travel}px`;
      renderer.setSize(width, height, false);
      const key = `${narrow}:${Math.round(length / 40)}`;
      if (key !== layoutKey) { layoutKey = key; build(); }
      entries.forEach((entry, index) => {
        entry.box.scale.set(length, thickness, depth);
        entry.group.children[1].scale.set(length * 1.12, thickness * 3.4, 1);
        entry.group.children[1].position.z = -depth / 2 - 24;
        entry.group.userData.baseY = -(index * gap + gap / 2 + pad);
      });
    };

    const place = () => {
      const rect = host.getBoundingClientRect();
      const vh = window.innerHeight;
      const vanishing = vh * 0.5 - rect.top; // canvas-space y of the screen's middle
      const full = 2 * Math.max(Math.abs(vanishing), Math.abs(height - vanishing), 200);
      const camZ = full / 2 / Math.tan((FOV / 2) * Math.PI / 180); // constant perspective, however far the middle of the screen is
      camera.fov = FOV;
      camera.aspect = width / full;
      camera.setViewOffset(width, full, 0, full / 2 - vanishing, width, height);
      camera.position.set(width / 2, -vanishing, camZ);
      camera.lookAt(width / 2, -vanishing, 0);
      camera.updateProjectionMatrix();
      const now = performance.now();
      const progress = travel > 0 ? Math.max(0, Math.min(1, (STICK - outer.getBoundingClientRect().top) / travel)) : 0;
      const offset = progress * visualTravel;
      entries.forEach((entry, index) => {
        const screenY = rect.top + index * gap + gap / 2 + pad - offset;
        const distance = Math.max(-1.3, Math.min(1.3, (screenY - vh * 0.5) / vh));
        entry.hover += ((index === hovered ? 1 : 0) - entry.hover) * 0.16;
        const born = Math.min(1, Math.max(0, (now - entry.born) / 750));
        const eased = 1 - Math.pow(1 - born, 3);
        entry.group.visible = born > 0.001;
        entry.group.position.set(width / 2, (entry.group.userData.baseY as number) + offset - (1 - eased) * 90 + entry.hover * thickness * 0.5, entry.hover * 80 - (1 - eased) * 260);
        entry.group.rotation.x = distance * 0.36 + (1 - eased) * 1.1 - entry.hover * 0.22;
        entry.group.rotation.y = entry.hover * 0.05;
        entry.group.scale.setScalar(1 - Math.abs(distance) * 0.06);
      });
      // the caption sits beside the hovered book: odd books on the left, even books on the right
      if (hovered >= 0 && entries[hovered] && wide) {
        const book = books[hovered];
        const vector = new THREE.Vector3(0, 0, 0).applyMatrix4(entries[hovered].group.matrixWorld).project(camera);
        const side = Math.min(240, (width - length) / 2 - 96);
        const left = hovered % 2 === 0; // the first book is book 1: odd
        caption.style.opacity = "1";
        caption.style.width = `${side}px`;
        caption.style.top = `${(-vector.y * 0.5 + 0.5) * height}px`;
        caption.style.transform = "translateY(-50%)";
        caption.style.left = left ? `${Math.max(0, (width - length) / 2 - 96 - side)}px` : "auto";
        caption.style.right = left ? "auto" : `${Math.max(0, (width - length) / 2 - 96 - side)}px`;
        caption.style.textAlign = left ? "right" : "left";
        caption.textContent = `${book.excerpt || book.title}${book.readingTime ? `  ·  ${book.readingTime.toLowerCase()}` : ""}`;
        caption.style.display = "-webkit-box";
        caption.style.setProperty("-webkit-line-clamp", "5");
        caption.style.setProperty("-webkit-box-orient", "vertical");
        caption.style.overflow = "hidden";
      } else caption.style.opacity = "0";
    };

    const render = () => {
      frame = requestAnimationFrame(render);
      if (!visible || document.hidden) return;
      place();
      renderer.render(scene, camera);
    };

    const pick = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(entries.map((entry) => entry.box), false)[0];
      return hit ? (hit.object.userData.index as number) : -1;
    };
    const canvasElement = renderer.domElement;
    canvasElement.style.touchAction = "pan-y";
    const onMove = (event: PointerEvent) => { if (event.pointerType === "touch") return; hovered = pick(event); canvasElement.style.cursor = hovered >= 0 ? "pointer" : "default"; };
    const onLeave = () => { hovered = -1; };
    const onDown = (event: PointerEvent) => { down = { x: event.clientX, y: event.clientY }; };
    const onUp = (event: PointerEvent) => {
      if (!down) return;
      const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
      down = null;
      if (moved > 8) return;
      const index = pick(event);
      if (index >= 0) openRef.current(index);
    };
    canvasElement.addEventListener("pointermove", onMove);
    canvasElement.addEventListener("pointerleave", onLeave);
    canvasElement.addEventListener("pointerdown", onDown);
    canvasElement.addEventListener("pointerup", onUp);

    const resize = new ResizeObserver(layout);
    resize.observe(host);
    const intersect = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { rootMargin: "200px" });
    intersect.observe(host);
    layout();
    render();
    // Once the logo and fonts are ready, redraw every spine and cover with them.
    const refresh = () => { layoutKey = ""; layout(); };
    void loadImage("/images/katalyst-logo.png").then((image) => { logoImage = image; refresh(); });
    void ensureFonts().then(refresh);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect(); intersect.disconnect();
      canvasElement.removeEventListener("pointermove", onMove);
      canvasElement.removeEventListener("pointerleave", onLeave);
      canvasElement.removeEventListener("pointerdown", onDown);
      canvasElement.removeEventListener("pointerup", onUp);
      entries.forEach((entry) => disposeTree(entry.group));
      shadow.dispose(); bump.dispose();
      scene.environment?.dispose(); pmrem.dispose();
      renderer.dispose();
      canvasElement.remove();
    };
  }, [books, onUnavailable]);

  return (
    <>
      <div ref={outerRef} className="relative mx-auto w-full max-w-5xl">
        <div className="sticky top-20">
        <div ref={hostRef} aria-hidden className="w-full [mask-image:linear-gradient(transparent,#000_9%,#000_91%,transparent)]" />
        <div ref={captionRef} aria-hidden className="pointer-events-none absolute top-0 text-[15px] leading-relaxed font-medium text-foreground/85 opacity-0 transition-opacity duration-200" />
        </div>
        <ul className="sr-only">{books.map((book) => <li key={book.slug}><Link href={`/journal/${book.slug}`}>{book.title}</Link></li>)}</ul>
      </div>
    </>
  );
}
