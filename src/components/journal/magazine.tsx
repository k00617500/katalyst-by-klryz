"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { coverColorFor } from "@/lib/journal-cover";
import { drawCover, ensureFonts, loadImage } from "@/lib/cover-art";
import { paintMagazine } from "@/lib/magazine/pages";
import { createMagazine, type Magazine, type MagazineView } from "@/lib/magazine/curl";
import type { JournalBook } from "@/components/journal/book-visuals";

const SANS = "var(--font-instrument), 'Instrument Sans', system-ui, sans-serif";
const paperSound = (kind: "page" | "open" | "close") => window.dispatchEvent(new CustomEvent("katalyst-paper", { detail: kind }));

/** The magazine cover: masthead, full-bleed art and a serif cover line, coloured per journal. */
export function MagazineCover({ book, className, shine }: { book: Pick<JournalBook, "slug" | "title" | "coverImage" | "coverColor" | "coverCredit">; className?: string; shine?: boolean }) {
  const color = coverColorFor(book.slug, book.coverColor);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void (async () => {
      await ensureFonts();
      const image = book.coverImage ? await loadImage(book.coverImage) : null;
      const canvas = drawCover({ slug: book.slug, title: book.title, credit: book.coverCredit }, color, 720, 1000, image);
      if (alive) setUrl(canvas.toDataURL("image/jpeg", 0.93));
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.slug, book.title, book.coverImage, book.coverColor]);
  return (
    <div className={`mag-cover ${shine ? "mag-shine" : ""} ${className ?? ""}`} style={{ background: color.bg }}>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="absolute inset-0 size-full object-cover" />
      )}
      <span className="mag-gloss" />
    </div>
  );
}

/** Opens a journal as a magazine whose pages bend and turn like paper. */
export function Flipbook({ book, onClose, translucent }: { book: JournalBook; onClose: () => void; translucent?: boolean }) {
  const router = useRouter();
  const host = useRef<HTMLDivElement>(null);
  const magazine = useRef<Magazine | null>(null);
  const [view, setView] = useState<MagazineView | null>(null);
  const [failed, setFailed] = useState(false);
  const [closing, setClosing] = useState(false);
  const href = `/journal/${book.slug}`;

  useEffect(() => {
    let alive = true;
    const width = Math.min(window.innerWidth, Math.max(window.innerWidth / 2, 360), Math.max(320, (window.innerHeight - 150) * 0.72));
    const pixels = Math.max(700, Math.min(1500, width * Math.min(window.devicePixelRatio || 1, 2) * 1.15));
    void paintMagazine(book, pixels / 1000)
      .then((pages) => {
        if (!alive || !host.current) return;
        magazine.current = createMagazine(host.current, pages, { onView: setView, onTurn: paperSound, onLink: () => router.push(href) });
      })
      .catch(() => { if (alive) setFailed(true); });
    return () => {
      alive = false;
      magazine.current?.dispose();
      magazine.current = null;
    };
  }, [book, href, router]);

  const close = useCallback(() => { setClosing(true); window.setTimeout(onClose, 260); }, [onClose]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      else if (event.key === "ArrowRight") magazine.current?.next();
      else if (event.key === "ArrowLeft") magazine.current?.previous();
    };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [close]);

  const at = view?.view ?? 0;
  const views = view?.views ?? 0;
  return (
    <div role="dialog" aria-modal="true" aria-label={`${book.title} — magazine`} style={{ fontFamily: SANS }} className={`flipbook fixed inset-0 z-[80] text-neutral-900 dark:text-neutral-100 ${translucent ? "bg-[#fffffe]/45 backdrop-blur-md dark:bg-[#2d2d30]/55" : "bg-[#fffffe] dark:bg-[#2d2d30]"} ${closing ? "is-closing" : ""}`}>
      <button type="button" onClick={close} aria-label="Close magazine" className="absolute top-4 right-4 z-10 rounded-full bg-black/5 p-2.5 transition-colors hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/20"><X className="size-5" /></button>
      <p className="absolute top-5 left-1/2 hidden max-w-[50%] -translate-x-1/2 truncate text-sm font-medium opacity-70 sm:block">{book.title}</p>

      <div ref={host} aria-hidden="true" className="absolute inset-x-0 top-16 bottom-24 sm:inset-x-20" />
      {!view && !failed && <p className="pointer-events-none absolute inset-0 grid place-items-center text-sm opacity-60">Printing the pages…</p>}
      {failed && <p className="absolute inset-x-8 top-1/3 mx-auto max-w-md text-center">{book.excerpt}</p>}
      <article className="sr-only">
        <h2>{book.title}</h2>
        {(book.blocks ?? []).map((block, i) => (block.type === "heading" ? <h3 key={i}>{block.text}</h3> : <p key={i}>{block.text}</p>))}
      </article>

      <button type="button" onClick={() => magazine.current?.previous()} disabled={at === 0} aria-label="Previous page" className="fb-arrow left-3 sm:left-8"><ChevronLeft className="size-6" /></button>
      <button type="button" onClick={() => magazine.current?.next()} disabled={!view || at === views - 1} aria-label="Next page" className="fb-arrow right-3 sm:right-8"><ChevronRight className="size-6" /></button>

      <div className="absolute inset-x-0 bottom-5 flex flex-col items-center gap-3">
        <div className="flex max-w-full flex-wrap items-center justify-center gap-2.5 px-4" role="tablist" aria-label="Pages">
          {Array.from({ length: views }, (_, i) => (
            <button key={i} type="button" role="tab" aria-selected={i === at} aria-label={i === 0 ? "Cover" : i === views - 1 ? "Back cover" : `${view?.single ? "Page" : "Spread"} ${i}`} onClick={() => magazine.current?.go(i)} className="size-3 rounded-full border-2 transition-all" style={{ borderColor: "currentColor", background: i === at ? "currentColor" : "transparent", transform: i === at ? "scale(1.2)" : undefined }} />
          ))}
        </div>
        <Link href={href} className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">Read the full article <ArrowRight className="size-3.5" /></Link>
      </div>
    </div>
  );
}
