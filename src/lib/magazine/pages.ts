import { coverColorFor, initialsOf, type CoverColor } from "@/lib/journal-cover";
import { drawCover, ensureFonts, grainPass, loadImage, sansFamily, serifFamily, wrapText } from "@/lib/cover-art";
import type { JournalPhoto } from "@/data/journal-photos";
import { profile } from "@/data/profile";

/**
 * Lays out a journal as a magazine, one canvas per page, so the pages can be bent and turned like paper.
 * Everything is drawn on a 1000 × 1389 page and scaled to the resolution asked for.
 */

export const PAGE_W = 1000;
export const PAGE_H = 1389;
const MARGIN = 78;
const INNER = PAGE_W - MARGIN * 2;
const GUTTER = 40;
const COLUMN = (INNER - GUTTER) / 2;
const INK = "#171612";
const TEXT = "#2b2923";
const MUTED = "#6d695e";
const PAPER = "#fdfbf6";
const MAX_ARTICLE_PAGES = 7;

export type TextBlock = { type: "heading" | "text"; text: string };

export interface MagazineStory {
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  readingTime: string;
  coverColor?: string | null;
  coverImage?: string;
  coverCredit?: string;
  body?: string;
  blocks?: TextBlock[];
  photos?: JournalPhoto[];
}

export interface MagazinePage {
  canvas: HTMLCanvasElement;
  /** A clickable "read the full article" area, in page units. */
  link?: { x: number; y: number; w: number; h: number };
}

type Picture = { image: HTMLImageElement | null; credit?: string };
type Box = { x: number; y: number; w: number; h: number };
type Ctx = CanvasRenderingContext2D;

const spacing = (g: Ctx, value: number) => { (g as unknown as { letterSpacing: string }).letterSpacing = `${value}px`; };

function fonts() {
  const serif = serifFamily(), sans = sansFamily();
  return {
    display: (g: Ctx, size: number, weight = 500) => { g.font = `${weight} ${size}px ${serif}`; spacing(g, -0.015 * size); },
    text: (g: Ctx, size: number, weight = 400) => { g.font = `${weight} ${size}px ${sans}`; spacing(g, 0); },
    label: (g: Ctx, size = 21) => { g.font = `600 ${size}px ${sans}`; spacing(g, size * 0.16); },
  };
}
type Fonts = ReturnType<typeof fonts>;

function sheet(scale: number, fill = PAPER) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(PAGE_W * scale);
  canvas.height = Math.round(PAGE_H * scale);
  const g = canvas.getContext("2d")!;
  g.scale(canvas.width / PAGE_W, canvas.height / PAGE_H);
  g.fillStyle = fill;
  g.fillRect(0, 0, PAGE_W, PAGE_H);
  g.textBaseline = "alphabetic";
  return { canvas, g };
}

/** A poster made from the cover colours, for when a photo cannot be loaded. */
function poster(g: Ctx, box: Box, color: CoverColor) {
  const [dark, mid, soft, light] = color.tones;
  g.fillStyle = mid; g.fillRect(box.x, box.y, box.w, box.h);
  g.fillStyle = light; g.beginPath(); g.arc(box.x + box.w * 0.68, box.y + box.h * 0.36, Math.min(box.w, box.h) * 0.32, 0, Math.PI * 2); g.fill();
  g.fillStyle = soft; g.fillRect(box.x, box.y + box.h * 0.66, box.w, box.h * 0.09);
  g.fillStyle = dark; g.beginPath(); g.moveTo(box.x, box.y + box.h); g.arc(box.x, box.y + box.h, Math.min(box.w, box.h) * 0.45, -Math.PI / 2, 0); g.fill();
}

/** Fills a box with a photo (cropped, never stretched) and prints its credit in the corner. */
function photo(g: Ctx, f: Fonts, picture: Picture, box: Box, color: CoverColor, credit = true) {
  g.save();
  g.beginPath(); g.rect(box.x, box.y, box.w, box.h); g.clip();
  const image = picture.image;
  if (!image) poster(g, box, color);
  else {
    const scale = Math.max(box.w / image.width, box.h / image.height);
    g.imageSmoothingQuality = "high";
    g.drawImage(image, box.x + (box.w - image.width * scale) / 2, box.y + (box.h - image.height * scale) / 2, image.width * scale, image.height * scale);
    if (credit && picture.credit) {
      f.text(g, 15, 500);
      const text = `Photo: ${picture.credit}`;
      const w = g.measureText(text).width + 22;
      g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(box.x + box.w - w, box.y + box.h - 30, w, 30);
      g.fillStyle = "rgba(255,255,255,.92)"; g.textAlign = "left"; g.fillText(text, box.x + box.w - w + 11, box.y + box.h - 10);
    }
  }
  g.restore();
}

/** The running head and folio that every inside page shares. */
function furniture(g: Ctx, f: Fonts, folio: number, head: string) {
  const left = folio % 2 === 1;
  g.fillStyle = INK; g.fillRect(MARGIN, 66, INNER, 7);
  f.display(g, 38, 700);
  g.textAlign = left ? "left" : "right";
  g.fillText("katalyst", left ? MARGIN : PAGE_W - MARGIN, 118);
  f.label(g, 19);
  g.textAlign = left ? "right" : "left";
  let title = head.toUpperCase();
  while (g.measureText(title).width > INNER - 220 && title.length > 4) title = `${title.slice(0, -2).trimEnd()}…`;
  g.fillText(title, left ? PAGE_W - MARGIN : MARGIN, 116);

  g.fillStyle = "rgba(23,22,18,.22)"; g.fillRect(MARGIN, PAGE_H - 104, INNER, 1.5);
  g.fillStyle = INK; f.display(g, 40);
  g.textAlign = left ? "left" : "right";
  g.fillText(String(folio).padStart(2, "0"), left ? MARGIN : PAGE_W - MARGIN, PAGE_H - 60);
  g.fillStyle = MUTED; f.label(g, 17);
  g.textAlign = left ? "right" : "left";
  g.fillText(`PORTFOLIO · ${initialsOf(profile.name)}`, left ? PAGE_W - MARGIN : MARGIN, PAGE_H - 62);
  g.textAlign = "left";
}

/** Draws wrapped lines and returns the baseline after the last one. */
function lines(g: Ctx, text: string, x: number, y: number, width: number, leading: number, max = 20) {
  const all = wrapText(g, text, width);
  const shown = all.slice(0, max);
  if (all.length > max) shown[max - 1] = `${shown[max - 1].replace(/[\s.,;:]+$/, "")}…`;
  shown.forEach((line, i) => g.fillText(line, x, y + i * leading));
  return y + shown.length * leading;
}

/* ------------------------------------------------------------------ the running text */

type Cursor = { block: number; word: number };
const BODY = 29, LEADING = 43, GAP = 22, HEAD = 36, HEAD_LEADING = 41;

/**
 * Pours the article into the boxes in order, starting at `from`. Returns where it stopped and the lowest point reached
 * in each box. With `dropcap`, the very first paragraph opens with a large initial.
 */
function pour(g: Ctx, f: Fonts, blocks: TextBlock[], from: Cursor, boxes: Box[], color: CoverColor, dropcap: boolean) {
  const cursor = { ...from };
  const bottoms = boxes.map((box) => box.y);
  let initial = dropcap;
  for (let b = 0; b < boxes.length && cursor.block < blocks.length; b++) {
    const box = boxes[b], end = box.y + box.h;
    let y = box.y;
    while (cursor.block < blocks.length) {
      const block = blocks[cursor.block];
      if (block.type === "heading") {
        f.display(g, HEAD, 600);
        const wrapped = wrapText(g, block.text, box.w);
        const top = y === box.y ? y : y + 10;
        // a heading never sits alone at the foot of a column
        if (top + wrapped.length * HEAD_LEADING + LEADING * 2 > end) break;
        g.fillStyle = INK;
        wrapped.forEach((line, i) => g.fillText(line, box.x, top + HEAD + i * HEAD_LEADING));
        y = top + wrapped.length * HEAD_LEADING + 14;
        cursor.block++;
        cursor.word = 0;
        bottoms[b] = y;
        continue;
      }
      const words = block.text.split(/\s+/).filter(Boolean);
      f.text(g, BODY);
      let capWidth = 0, capLines = 0;
      if (initial && cursor.word === 0 && words[0]) {
        const letter = words[0].slice(0, 1);
        f.display(g, 118, 500);
        capWidth = g.measureText(letter).width + 14;
        capLines = 2;
        g.fillStyle = color.ink;
        g.fillText(letter, box.x, y + LEADING + 40);
        words[0] = words[0].slice(1);
        initial = false;
        f.text(g, BODY);
      }
      g.fillStyle = TEXT;
      let full = false;
      while (cursor.word < words.length) {
        if (y + LEADING > end) { full = true; break; }
        const indent = capLines > 0 ? capWidth : 0;
        let line = words[cursor.word++];
        while (cursor.word < words.length && g.measureText(`${line} ${words[cursor.word]}`).width <= box.w - indent) line += ` ${words[cursor.word++]}`;
        g.fillText(line, box.x + indent, y + BODY);
        y += LEADING;
        capLines--;
        bottoms[b] = y;
      }
      if (full) break;
      cursor.block++;
      cursor.word = 0;
      y += GAP;
    }
  }
  return { cursor, bottoms };
}

const sentences = (text: string) => text.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/).filter(Boolean);

const opening = (text: string, count = 6) => {
  const words = (sentences(text)[0] ?? text).split(" ");
  return `${words.slice(0, count).join(" ").replace(/[.,;:]$/, "")}${words.length > count ? "…" : ""}`;
};

/** A headline for the page that starts at `from`: the first sentence to begin there, never the tail of one. */
function headlineAt(blocks: TextBlock[], from: Cursor) {
  const block = blocks[from.block];
  if (block.type === "heading") return block.text;
  if (from.word === 0) return opening(block.text);
  const words = block.text.split(/\s+/).filter(Boolean);
  const start = words.findIndex((_, i) => i >= from.word && /[.!?]["”']?$/.test(words[i - 1] ?? ""));
  if (start >= 0) return opening(words.slice(start).join(" "));
  const next = blocks[from.block + 1];
  return next ? opening(next.text) : opening(sentences(block.text).at(-1) ?? block.text);
}

/* ------------------------------------------------------------------ the magazine */

const columns = (y: number, bottom = PAGE_H - 130): Box[] => [
  { x: MARGIN, y, w: COLUMN, h: bottom - y },
  { x: MARGIN + COLUMN + GUTTER, y, w: COLUMN, h: bottom - y },
];

/** Paints every page of the magazine, front cover to back cover. There is always an even number of them. */
export async function paintMagazine(story: MagazineStory, scale: number): Promise<MagazinePage[]> {
  await ensureFonts();
  const color = coverColorFor(story.slug, story.coverColor);
  const f = fonts();

  const wanted: JournalPhoto[] = story.photos?.length ? story.photos : story.coverImage ? [{ src: story.coverImage }] : [];
  const [cover, portrait, logo, ...loaded] = await Promise.all([
    story.coverImage ? loadImage(story.coverImage) : Promise.resolve(null),
    loadImage("/images/profile/profile-img-w.png"),
    loadImage("/images/katalyst-logo.png"),
    ...wanted.map((item) => loadImage(item.src)),
  ]);
  const gallery: Picture[] = wanted.map((item, i) => ({ image: loaded[i] ?? null, credit: item.credit })).filter((item) => item.image);
  // the cover takes the first picture, so the inside starts from the second
  let turn = 1;
  const next = (): Picture => (gallery.length ? gallery[turn++ % gallery.length] : { image: null });

  const blocks: TextBlock[] = story.blocks?.length ? story.blocks : [{ type: "text", text: story.body || story.excerpt || story.title }];
  const pages: MagazinePage[] = [];

  // front cover
  {
    const canvas = drawCover({ slug: story.slug, title: story.title, credit: story.coverCredit }, color, Math.round(PAGE_W * scale), Math.round(PAGE_H * scale), cover);
    pages.push({ canvas });
  }

  // opening page: one picture to the edges with the title set over it
  {
    const { canvas, g } = sheet(scale);
    photo(g, f, next(), { x: 0, y: 0, w: PAGE_W, h: PAGE_H }, color, true);
    const shade = g.createLinearGradient(0, 0, 0, PAGE_H);
    shade.addColorStop(0, "rgba(0,0,0,.45)"); shade.addColorStop(0.28, "rgba(0,0,0,.08)"); shade.addColorStop(0.5, "rgba(0,0,0,.3)"); shade.addColorStop(1, "rgba(0,0,0,.9)");
    g.fillStyle = shade; g.fillRect(0, 0, PAGE_W, PAGE_H - 32);
    g.fillStyle = "#ffffff";
    f.label(g);
    g.fillText("THE PORTFOLIO ISSUE", MARGIN, 108);
    g.textAlign = "right"; g.fillText(initialsOf(profile.name), PAGE_W - MARGIN, 108); g.textAlign = "left";
    g.fillRect(MARGIN, 130, INNER, 2);
    const size = story.title.length > 42 ? 92 : 118;
    f.display(g, size, 600);
    const title = wrapText(g, story.title, INNER);
    f.text(g, 32);
    const standfirst = wrapText(g, story.excerpt, INNER).slice(0, 4);
    let y = PAGE_H - 96 - standfirst.length * 45 - title.length * size * 1.04;
    f.label(g);
    g.fillText((story.category || "Feature").toUpperCase(), MARGIN, y - size * 0.55);
    f.display(g, size, 600);
    title.forEach((line, i) => g.fillText(line, MARGIN, y + i * size * 1.04 + size * 0.5));
    y += title.length * size * 1.04 + 34;
    f.text(g, 32);
    standfirst.forEach((line, i) => g.fillText(line, MARGIN, y + i * 45));
    pages.push({ canvas });
  }

  // the contents page is painted last, once the page numbers are known
  const contents = pages.push({ canvas: sheet(scale).canvas }) - 1;
  const entries: { folio: number; title: string }[] = [];
  // its picture is set aside now, so the page it faces never shows the same one
  const index = next();

  const quote = sentences(blocks.filter((b) => b.type === "text").map((b) => b.text).join(" ")).slice(1).find((s) => s.length >= 60 && s.length <= 150);
  let cursor: Cursor = { block: 0, word: 0 };
  for (let i = 0; i < MAX_ARTICLE_PAGES && cursor.block < blocks.length; i++) {
    const folio = pages.length;
    const { canvas, g } = sheet(scale);
    const design = i % 3;
    const start = blocks[cursor.block];
    const here = headlineAt(blocks, cursor);
    entries.push({ folio, title: here });
    let result;
    if (design === 0) {
      // a picture across the top, then a headline and two columns
      photo(g, f, next(), { x: 0, y: 150, w: PAGE_W, h: 440 }, color);
      furniture(g, f, folio, story.title);
      g.fillStyle = color.ink; f.label(g, 20);
      g.fillText((i === 0 ? story.category || "Feature" : "Continued").toUpperCase(), MARGIN, 642);
      // a heading from the article becomes the page's headline instead of being repeated in the column
      if (start.type === "heading") cursor = { block: cursor.block + 1, word: 0 };
      g.fillStyle = INK; f.display(g, 58, 600);
      const y = lines(g, here, MARGIN, 706, INNER, 64, 2);
      result = pour(g, f, blocks, cursor, columns(y - 20), color, i === 0);
    } else if (design === 1) {
      // two full columns over a wide picture
      furniture(g, f, folio, story.title);
      result = pour(g, f, blocks, cursor, columns(170, 818), color, false);
      // when the words run out early the picture grows up to meet them
      const top = result.cursor.block >= blocks.length ? Math.max(...result.bottoms) + 24 : 842;
      photo(g, f, next(), { x: MARGIN, y: top, w: INNER, h: PAGE_H - 130 - top }, color);
    } else {
      // a tall picture beside one long column
      furniture(g, f, folio, story.title);
      const side = columns(170);
      photo(g, f, next(), { x: side[1].x, y: 170, w: COLUMN + MARGIN, h: 640 }, color);
      result = pour(g, f, blocks, cursor, [side[0], { ...side[1], y: 840, h: side[1].y + side[1].h - 840 }], color, false);
    }
    cursor = result.cursor;
    // where the words run out early, a picture takes the rest of the page
    if (cursor.block >= blocks.length && design !== 1) {
      // beside a tall picture, the filler also has to start below it
      const used = design === 2 ? Math.max(result.bottoms[0], 810) : Math.max(...result.bottoms);
      if (PAGE_H - 130 - used > 240) photo(g, f, next(), { x: MARGIN, y: used + 30, w: INNER, h: PAGE_H - 160 - used }, color);
    }
    pages.push({ canvas });

    if (i === 0 && quote) {
      // a page given over to the line worth remembering
      const pulled = sheet(scale, color.tones[0]);
      const q = pulled.g;
      photo(q, f, next(), { x: 0, y: 0, w: PAGE_W, h: PAGE_H }, color);
      q.globalAlpha = 0.84; q.fillStyle = color.tones[0]; q.fillRect(0, 0, PAGE_W, PAGE_H - 32); q.globalAlpha = 1;
      q.fillStyle = color.onBg;
      f.display(q, 82, 500);
      const wrapped = wrapText(q, quote, INNER);
      const y = (PAGE_H - wrapped.length * 96) / 2 + 60;
      f.display(q, 300, 500);
      q.fillText("“", MARGIN - 14, y - 20);
      f.display(q, 82, 500);
      wrapped.forEach((line, n) => q.fillText(line, MARGIN, y + 60 + n * 96));
      q.fillRect(MARGIN, y + wrapped.length * 96 + 70, 190, 4);
      f.label(q);
      q.fillText(profile.name.toUpperCase(), MARGIN, y + wrapped.length * 96 + 130);
      grainPass(q, pulled.canvas.width, pulled.canvas.height, 5);
      pages.push({ canvas: pulled.canvas });
    }
  }
  const truncated = cursor.block < blocks.length;

  // the maker, and the way to the full piece
  {
    const folio = pages.length;
    const { canvas, g } = sheet(scale);
    furniture(g, f, folio, "The maker");
    photo(g, f, { image: portrait }, { x: MARGIN, y: 160, w: INNER, h: 660 }, color, false);
    g.fillStyle = INK; f.display(g, 66, 600);
    g.fillText(truncated ? "The story goes on" : "Thanks for reading", MARGIN, 910);
    g.fillStyle = TEXT; f.text(g, 31);
    const y = lines(g, `${profile.name} — ${profile.headline}`, MARGIN, 970, INNER, 45, 3);
    f.text(g, 29, 600);
    const label = "Read the full article  ↗";
    const link = { x: MARGIN, y: y + 18, w: g.measureText(label).width + 80, h: 82 };
    g.fillStyle = color.tones[0]; g.beginPath(); g.roundRect(link.x, link.y, link.w, link.h, 41); g.fill();
    g.fillStyle = color.tones[3]; g.fillText(label, link.x + 40, link.y + 51);
    pages.push({ canvas, link });
  }

  // the back cover has to land on an even page, so a full picture page fills the gap
  if (pages.length % 2 === 0) {
    const { canvas, g } = sheet(scale);
    photo(g, f, next(), { x: 0, y: 0, w: PAGE_W, h: PAGE_H }, color);
    const shade = g.createLinearGradient(0, PAGE_H * 0.55, 0, PAGE_H);
    shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(0,0,0,.82)");
    g.fillStyle = shade; g.fillRect(0, PAGE_H * 0.55, PAGE_W, PAGE_H * 0.45 - 32);
    g.fillStyle = "#ffffff"; f.display(g, 56, 600);
    const wrapped = wrapText(g, story.title, INNER);
    wrapped.forEach((line, i) => g.fillText(line, MARGIN, PAGE_H - 120 - (wrapped.length - 1 - i) * 62));
    f.label(g); g.fillText("PLATE · KATALYST PORTFOLIO", MARGIN, PAGE_H - 60);
    pages.push({ canvas });
  }

  // back cover
  {
    const { canvas, g } = sheet(scale, color.tones[0]);
    const wash = g.createLinearGradient(0, 0, PAGE_W, PAGE_H);
    wash.addColorStop(0, color.tones[1]); wash.addColorStop(1, color.tones[0]);
    g.fillStyle = wash; g.fillRect(0, 0, PAGE_W, PAGE_H);
    if (logo) { g.save(); g.beginPath(); g.roundRect(420, 450, 160, 160, 35); g.clip(); g.drawImage(logo, 420, 450, 160, 160); g.restore(); }
    g.fillStyle = color.tones[3]; g.textAlign = "center";
    f.display(g, 170, 700); g.fillText("katalyst", PAGE_W / 2, 790);
    f.label(g); g.fillText("THE PORTFOLIO ISSUE", PAGE_W / 2, 860);
    f.text(g, 25); g.fillText(story.readingTime.toLowerCase(), PAGE_W / 2, PAGE_H - 90);
    g.textAlign = "left";
    grainPass(g, canvas.width, canvas.height, 6);
    pages.push({ canvas });
  }

  // contents: big numerals beside each headline, and one more picture
  {
    const { canvas, g } = sheet(scale);
    furniture(g, f, contents, "In this issue");
    g.fillStyle = INK; f.display(g, 112);
    g.fillText("In this issue", MARGIN - 4, 280);
    let y = 330;
    for (const entry of entries.slice(0, 5)) {
      g.fillStyle = "rgba(23,22,18,.2)"; g.fillRect(MARGIN, y, INNER, 1.5);
      g.fillStyle = color.ink; f.display(g, 74); g.fillText(String(entry.folio).padStart(2, "0"), MARGIN, y + 86);
      g.fillStyle = INK; f.display(g, 36, 500);
      const wrapped = wrapText(g, entry.title, INNER - 170).slice(0, 2);
      wrapped.forEach((line, i) => g.fillText(line, MARGIN + 160, y + (wrapped.length === 1 ? 74 : 54) + i * 42));
      y += 124;
    }
    g.fillStyle = MUTED; f.text(g, 24);
    g.fillText(`${story.readingTime.toLowerCase()} · words by ${profile.name}`, MARGIN, y + 44);
    if (PAGE_H - 140 - (y + 80) > 200) photo(g, f, index, { x: MARGIN, y: y + 80, w: INNER, h: PAGE_H - 140 - (y + 80) }, color);
    pages[contents] = { canvas };
  }

  return pages;
}
