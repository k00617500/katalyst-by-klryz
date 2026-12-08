import { slugSeed, type CoverColor } from "@/lib/journal-cover";

/**
 * Cover art is drawn on a canvas so the flat cover, the folder and the 3D book all show exactly the same thing.
 * One uniform magazine format: a full-width masthead, an issue line, full-bleed art and a large serif cover line.
 */

export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

const rand = (seed: number) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const family = (variable: string, fallback: string) => {
  if (typeof document === "undefined") return fallback;
  // next/font renames its fonts, so the real family name is read from the CSS variable
  const name = getComputedStyle(document.body).getPropertyValue(variable).trim();
  return `${name ? `${name}, ` : ""}${fallback}`;
};

/** The magazine's headline serif. */
export const serifFamily = () => family("--font-gelasio", 'Gelasio, Georgia, serif');
/** The magazine's text face. */
export const sansFamily = () => family("--font-instrument", '"Instrument Sans", system-ui, "Segoe UI", Arial, sans-serif');

/** Canvas text doesn't make the browser fetch a font, so ask for both explicitly before drawing any cover. */
export async function ensureFonts() {
  try {
    await Promise.all([document.fonts.load(`600 40px ${serifFamily()}`), document.fonts.load(`600 20px ${sansFamily()}`)]);
    await document.fonts.ready;
  } catch { /* draw with the fallback */ }
}

export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Film grain: every pixel nudged up or down a little, so the whole surface reads as printed stock. */
export function grainPass(ctx: CanvasRenderingContext2D, w: number, h: number, amount = 20) {
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (Math.random() - 0.5) * 2 * amount;
    data[i] += n; data[i + 1] += n; data[i + 2] += n;
  }
  ctx.putImageData(image, 0, 0);
}

/* ------------------------------------------------------------------ colour helpers */

const rgb = (hex: string): [number, number, number] => {
  const value = hex.replace("#", "").slice(0, 6);
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
};

interface Palette { bg: string | ((ctx: CanvasRenderingContext2D, w: number, h: number) => CanvasGradient | string); c1: string; c2: string; c3: string; c4: string; text: string }

const saturation = (hex: string) => {
  const [r, g, b] = rgb(hex).map((x) => x / 255), max = Math.max(r, g, b), min = Math.min(r, g, b);
  return max === min ? 0 : (max - min) / (1 - Math.abs(max + min - 1));
};
const luminance = (hex: string) => { const [r, g, b] = rgb(hex); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };

/** The cover only ever uses the four tones of its palette: a background, and three or four tones for the illustration. */
function paletteFor(color: CoverColor, scheme: number): Palette {
  const [d0, d1, d2, d3] = color.tones;
  const accent = [d1, d2, d3, d0].reduce((best, tone) => (saturation(tone) > saturation(best) ? tone : best));
  const readable = (bg: string) => (luminance(bg) > 0.55 ? d0 : d3);
  const diagonal = (from: string, to: string) => (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const gradient = ctx.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, from); gradient.addColorStop(1, to);
    return gradient;
  };
  if (scheme === 0) return { bg: d3, c1: d1, c2: d0, c3: d2, c4: accent, text: readable(d3) === d3 ? d0 : readable(d3) };
  if (scheme === 1) return { bg: diagonal(d2, d0), c1: d3, c2: d0, c3: accent, c4: d1, text: readable(d1) };
  if (scheme === 2) return { bg: d0, c1: accent, c2: d3, c3: d2, c4: d1, text: d3 };
  return { bg: d2, c1: d0, c2: d3, c3: d1, c4: accent, text: readable(d2) };
}

/* ------------------------------------------------------------------ illustrations */

interface Box { x: number; y: number; w: number; h: number }

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

function illustrate(ctx: CanvasRenderingContext2D, kind: number, a: Box, p: Palette, seed: number) {
  const cx = a.x + a.w / 2;
  ctx.save();
  switch (kind) {
    case 0: { // bauhaus composition
      disc(ctx, a.x + a.w * 0.62, a.y + a.h * 0.4, a.h * 0.34, p.c1);
      ctx.fillStyle = p.c2; ctx.fillRect(a.x, a.y + a.h * 0.64, a.w * 0.58, a.h * 0.1);
      ctx.fillStyle = p.c3; ctx.beginPath(); ctx.moveTo(a.x, a.y + a.h); ctx.arc(a.x, a.y + a.h, a.h * 0.46, -Math.PI / 2, 0); ctx.closePath(); ctx.fill();
      disc(ctx, a.x + a.w * 0.2, a.y + a.h * 0.17, a.h * 0.085, p.c4);
      ctx.strokeStyle = p.c2; ctx.lineWidth = a.h * 0.012;
      ctx.beginPath(); ctx.moveTo(a.x, a.y + a.h * 0.32); ctx.lineTo(a.x + a.w, a.y + a.h * 0.32); ctx.stroke();
      ctx.fillStyle = p.c2; ctx.beginPath(); ctx.moveTo(a.x + a.w, a.y + a.h * 0.78); ctx.lineTo(a.x + a.w * 0.72, a.y + a.h); ctx.lineTo(a.x + a.w, a.y + a.h); ctx.closePath(); ctx.fill();
      break;
    }
    case 1: { // mosaic of blocks
      const cols = 4, rows = 5, cw = a.w / cols, ch = a.h / rows;
      const tones = [p.c1, p.c2, p.c3, p.c4, p.c1, p.c3];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const span = rand(seed + r * 9 + c) > 0.7 && c < cols - 1 ? 2 : 1;
        ctx.fillStyle = tones[Math.floor(rand(seed + r * 13 + c * 7) * tones.length)];
        ctx.fillRect(a.x + c * cw, a.y + r * ch, cw * span + 0.5, ch + 0.5);
        if (span === 2) c++;
      }
      break;
    }
    case 2: { // stacked arches
      const radii = [0.62, 0.5, 0.38, 0.26, 0.14], tones = [p.c1, p.c3, p.c2, p.c4, p.c1];
      radii.forEach((radius, i) => { ctx.fillStyle = tones[i]; ctx.beginPath(); ctx.arc(cx, a.y + a.h * 0.86, a.h * radius, Math.PI, 0); ctx.closePath(); ctx.fill(); });
      ctx.fillStyle = p.c2; ctx.fillRect(a.x, a.y + a.h * 0.86, a.w, a.h * 0.07);
      break;
    }
    case 3: { // sun over layered hills
      ctx.beginPath(); ctx.roundRect(a.x, a.y, a.w, a.h, a.w * 0.04); ctx.clip();
      ctx.fillStyle = p.c4; ctx.fillRect(a.x, a.y, a.w, a.h);
      disc(ctx, cx, a.y + a.h * 0.4, a.h * 0.2, p.c3);
      [[0.55, p.c1, 0.9], [0.68, p.c2, 1.5], [0.8, p.c3, 2.1]].forEach(([top, fill, phase], i) => {
        ctx.fillStyle = fill as string; ctx.beginPath(); ctx.moveTo(a.x, a.y + a.h);
        for (let x = 0; x <= a.w; x += 6) ctx.lineTo(a.x + x, a.y + a.h * (top as number) + Math.sin(x / a.w * Math.PI * 2 * (phase as number) + i * 1.7 + seed) * a.h * 0.045);
        ctx.lineTo(a.x + a.w, a.y + a.h); ctx.closePath(); ctx.fill();
      });
      break;
    }
    case 4: { // moon and mountains
      ctx.beginPath(); ctx.roundRect(a.x, a.y, a.w, a.h, a.w * 0.04); ctx.clip();
      ctx.fillStyle = p.c4; ctx.fillRect(a.x, a.y, a.w, a.h);
      disc(ctx, a.x + a.w * 0.62, a.y + a.h * 0.36, a.h * 0.25, p.c1);
      ctx.fillStyle = p.c2; ctx.beginPath(); ctx.moveTo(a.x - a.w * 0.1, a.y + a.h); ctx.lineTo(a.x + a.w * 0.34, a.y + a.h * 0.46); ctx.lineTo(a.x + a.w * 0.8, a.y + a.h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = p.c3; ctx.beginPath(); ctx.moveTo(a.x + a.w * 0.3, a.y + a.h); ctx.lineTo(a.x + a.w * 0.72, a.y + a.h * 0.62); ctx.lineTo(a.x + a.w * 1.1, a.y + a.h); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 9; i++) disc(ctx, a.x + rand(seed + i) * a.w, a.y + rand(seed + i + 40) * a.h * 0.42, a.h * 0.008, p.c2);
      break;
    }
    case 5: { // a Braun-style dial
      const R = a.h * 0.43, cy = a.y + a.h * 0.46;
      disc(ctx, cx, cy, R, p.c2);
      disc(ctx, cx, cy, R * 0.86, p.c4);
      ctx.strokeStyle = p.c2; ctx.lineWidth = a.h * 0.009; ctx.lineCap = "round";
      for (let i = 0; i < 48; i++) {
        const angle = Math.PI * 0.75 + (i / 47) * Math.PI * 1.5, long = i % 6 === 0;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(angle) * R * 0.8, cy + Math.sin(angle) * R * 0.8); ctx.lineTo(cx + Math.cos(angle) * R * (long ? 0.62 : 0.7), cy + Math.sin(angle) * R * (long ? 0.62 : 0.7)); ctx.stroke();
      }
      disc(ctx, cx, cy, R * 0.34, p.c1);
      ctx.lineWidth = a.h * 0.02; ctx.strokeStyle = p.c2;
      const hand = Math.PI * (0.9 + rand(seed) * 1.2);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(hand) * R * 0.74, cy + Math.sin(hand) * R * 0.74); ctx.stroke();
      disc(ctx, cx, cy, R * 0.07, p.c2);
      disc(ctx, cx, a.y + a.h * 0.96, a.h * 0.03, p.c3);
      break;
    }
    case 6: { // isometric cubes
      const s = a.h * 0.2;
      const cube = (x: number, y: number, top: string, left: string, right: string) => {
        const dx = s * 0.866, dy = s * 0.5;
        ctx.fillStyle = top; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + dx, y - s + dy); ctx.lineTo(x, y - s + dy * 2); ctx.lineTo(x - dx, y - s + dy); ctx.closePath(); ctx.fill();
        ctx.fillStyle = left; ctx.beginPath(); ctx.moveTo(x - dx, y - s + dy); ctx.lineTo(x, y - s + dy * 2); ctx.lineTo(x, y + dy * 2); ctx.lineTo(x - dx, y + dy); ctx.closePath(); ctx.fill();
        ctx.fillStyle = right; ctx.beginPath(); ctx.moveTo(x + dx, y - s + dy); ctx.lineTo(x, y - s + dy * 2); ctx.lineTo(x, y + dy * 2); ctx.lineTo(x + dx, y + dy); ctx.closePath(); ctx.fill();
      };
      const x0 = cx, y0 = a.y + a.h * 0.62, dx = s * 0.866;
      cube(x0 - dx, y0, p.c4, p.c1, p.c2);
      cube(x0 + dx, y0, p.c4, p.c3, p.c1);
      cube(x0, y0 - s * 0.5 - s * 0.5 * 1.0 + s * 0.0, p.c3, p.c2, p.c1);
      cube(x0, y0 + s * 1.0, p.c4, p.c2, p.c3);
      break;
    }
    default: { // paper collage
      const piece = (x: number, y: number, w: number, h: number, angle: number, fill: string) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.fillStyle = fill; ctx.shadowColor = "rgba(0,0,0,.18)"; ctx.shadowBlur = a.h * 0.02; ctx.shadowOffsetY = a.h * 0.01; ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore();
      };
      piece(cx - a.w * 0.12, a.y + a.h * 0.5, a.w * 0.6, a.h * 0.62, -0.12, p.c1);
      piece(cx + a.w * 0.16, a.y + a.h * 0.42, a.w * 0.36, a.h * 0.7, 0.1, p.c2);
      piece(cx - a.w * 0.02, a.y + a.h * 0.78, a.w * 0.7, a.h * 0.12, 0.04, p.c3);
      ctx.shadowColor = "transparent";
      disc(ctx, cx - a.w * 0.2, a.y + a.h * 0.3, a.h * 0.13, p.c4);
      break;
    }
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ the cover */

export interface CoverBook { slug: string; title: string; credit?: string }

const spacing = (ctx: CanvasRenderingContext2D, value: number) => { (ctx as unknown as { letterSpacing: string }).letterSpacing = `${value}px`; };

export function drawCover(book: CoverBook, color: CoverColor, w: number, h: number, image?: HTMLImageElement | null) {
  const element = document.createElement("canvas");
  element.width = w; element.height = h;
  const ctx = element.getContext("2d")!;
  const seed = slugSeed(book.slug);
  const u = w / 100;
  const scheme = Math.floor(seed / 8) % 4;
  const palette = paletteFor(color, scheme);
  let text = palette.text;
  const serif = serifFamily(), sans = sansFamily();
  const margin = 6.5 * u;

  if (image) {
    const scale = Math.max(w / image.width, h / image.height);
    ctx.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2, image.width * scale, image.height * scale);
    const fade = ctx.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, "rgba(0,0,0,.55)"); fade.addColorStop(0.28, "rgba(0,0,0,.05)"); fade.addColorStop(0.52, "rgba(0,0,0,.12)"); fade.addColorStop(1, "rgba(0,0,0,.8)");
    ctx.fillStyle = fade; ctx.fillRect(0, 0, w, h);
    text = "#ffffff";
  } else {
    const bg = typeof palette.bg === "function" ? palette.bg(ctx, w, h) : palette.bg;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    // the art runs off both sides, between the masthead and the cover line
    illustrate(ctx, seed % 8, { x: -4 * u, y: h * 0.215, w: 108 * u, h: h * 0.43 }, palette, seed);
  }
  if (image) { ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 2 * u; }
  ctx.fillStyle = text;
  ctx.strokeStyle = text;
  ctx.textBaseline = "alphabetic";

  // masthead, sized to run the full width of the page
  ctx.textAlign = "left";
  ctx.font = `700 100px ${serif}`;
  spacing(ctx, -4);
  const masthead = (100 * (w - margin * 2)) / ctx.measureText("katalyst").width;
  ctx.font = `700 ${masthead}px ${serif}`;
  spacing(ctx, -0.04 * masthead);
  ctx.fillText("katalyst", margin, h * 0.035 + masthead * 0.76);

  // issue line between two hairlines
  const issueY = h * 0.035 + masthead * 1.04;
  ctx.fillRect(margin, issueY, w - margin * 2, Math.max(1, 0.3 * u));
  ctx.font = `600 ${2.8 * u}px ${sans}`;
  spacing(ctx, 0.5 * u);
  ctx.fillText("THE PORTFOLIO ISSUE", margin, issueY + 4.8 * u);
  ctx.textAlign = "right";
  ctx.fillText(`No. ${String((seed % 24) + 1).padStart(2, "0")}`, w - margin, issueY + 4.8 * u);
  ctx.textAlign = "left";

  // the cover line: the title, large and ranged left
  const maxW = w - margin * 2, maxH = h * 0.2, leading = 1.06;
  let size = 11.5 * u, lines: string[] = [];
  for (let s = 11.5 * u; s >= 4.8 * u; s -= 0.4 * u) {
    ctx.font = `600 ${s}px ${serif}`;
    spacing(ctx, -0.02 * s);
    lines = wrapText(ctx, book.title, maxW);
    size = s;
    if (lines.length * s * leading <= maxH && lines.every((line) => ctx.measureText(line).width <= maxW)) break;
  }
  ctx.font = `600 ${size}px ${serif}`;
  spacing(ctx, -0.02 * size);
  const shown = lines.slice(0, 5);
  const bottom = h * 0.875;
  shown.forEach((line, i) => ctx.fillText(line, margin, bottom - (shown.length - 1 - i) * size * leading));

  // foot of the cover: byline and a barcode
  ctx.font = `500 ${2.9 * u}px ${sans}`;
  spacing(ctx, 0);
  ctx.fillText("Work, words & process", margin, h * 0.925);
  ctx.fillText("by Meryll Klaryze", margin, h * 0.925 + 4 * u);
  ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
  const codeW = 17 * u, codeH = 8.5 * u, codeX = w - margin - codeW, codeY = h * 0.955 - codeH;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(codeX, codeY, codeW, codeH);
  ctx.fillStyle = "#111111";
  for (let x = codeX + 1.2 * u, i = 0; x < codeX + codeW - 1.4 * u; i++) {
    const bar = (0.25 + rand(seed + i) * 0.55) * u;
    ctx.fillRect(x, codeY + u, bar, codeH - 2 * u);
    x += bar + (0.25 + rand(seed + i + 90) * 0.45) * u;
  }

  if (image && book.credit) {
    ctx.font = `500 ${1.5 * u}px ${sans}`;
    ctx.fillStyle = "rgba(255,255,255,.8)";
    ctx.fillText(`Photo: ${book.credit}`, margin, h * 0.985);
  }

  // glossy stock: fine grain and a soft sheen
  grainPass(ctx, w, h, 6);
  const sheen = ctx.createLinearGradient(0, 0, w, h * 0.7);
  sheen.addColorStop(0.2, "rgba(255,255,255,0)"); sheen.addColorStop(0.38, "rgba(255,255,255,.14)"); sheen.addColorStop(0.55, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen; ctx.fillRect(0, 0, w, h);
  return element;
}
