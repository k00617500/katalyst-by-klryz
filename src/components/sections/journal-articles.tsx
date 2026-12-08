"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ViewToggle, type ContentView } from "@/components/ui/view-toggle";
import { BookSpine, formatDate, type JournalBook } from "@/components/journal/book-visuals";
import { Flipbook } from "@/components/journal/magazine";
import { ShelfGrid } from "@/components/journal/shelf";

/**
 * List view: a stack of slim book spines in 3D. Spines tilt and fade with their distance from the middle of the
 * screen as you scroll, and the one under the cursor slides out toward you. Grid view: a bookshelf of covers on translucent rails.
 */
function SpineStack({ books, onOpen }: { books: JournalBook[]; onOpen: (index: number) => void }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const middle = window.innerHeight * 0.55;
      root.querySelectorAll<HTMLElement>("[data-spine]").forEach((item) => {
        const rect = item.getBoundingClientRect();
        const distance = Math.max(-1.4, Math.min(1.4, (rect.top + rect.height / 2 - middle) / window.innerHeight));
        item.style.setProperty("--rx", `${distance * -26}deg`);
        item.style.setProperty("--s", `${1 - Math.abs(distance) * 0.12}`);
        item.style.setProperty("--o", `${Math.max(0.15, 1 - Math.abs(distance) * 0.8)}`);
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  }, [books]);

  return (
    <div ref={rootRef} className="spine-stack mx-auto flex max-w-3xl flex-col gap-5 py-6" style={{ perspective: "1100px" }}>
      {books.map((book, index) => (
        <button key={book.slug} type="button" onClick={() => onOpen(index)} data-spine className="spine-item group block w-full text-left" style={{ animationDelay: `${Math.min(index, 8) * 70}ms` }}>
          <BookSpine book={book} className="spine-face" />
          <span className="spine-pages block h-1.5" />
          <span className="spine-caption grid grid-rows-[0fr] transition-[grid-template-rows,opacity] duration-300 group-hover:grid-rows-[1fr] group-focus-visible:grid-rows-[1fr]">
            <span className="overflow-hidden"><span className="block pt-3 text-sm text-muted-foreground"><span className="font-mono text-xs">{formatDate(book.date)} · {book.readingTime}</span> — {book.excerpt}</span></span>
          </span>
        </button>
      ))}
    </div>
  );
}

const BookStack3D = dynamic(() => import("@/components/journal/book-3d").then((module) => module.BookStack3D), { ssr: false });

export function JournalArticles({ articles }: { articles: JournalBook[] }) {
  const [view, setView] = useState<ContentView>("list");
  const [webgl, setWebgl] = useState(true);
  const [open, setOpen] = useState<number | null>(null);
  const unavailable = useCallback(() => setWebgl(false), []);
  return <>
    <div className="mb-8 flex items-center justify-between gap-4"><p className="text-sm text-muted-foreground">Field notes on design, development, and building useful things.</p><ViewToggle value={view} onChange={setView} /></div>
    {view === "grid"
      ? <div key="grid" className="journal-swap"><ShelfGrid books={articles} onOpen={setOpen} /></div>
      : <div key="list" className="journal-swap">{webgl ? <BookStack3D books={articles} onOpen={setOpen} onUnavailable={unavailable} /> : <SpineStack books={articles} onOpen={setOpen} />}</div>}
    {open !== null && articles[open] && <Flipbook book={articles[open]} onClose={() => setOpen(null)} />}
  </>;
}
