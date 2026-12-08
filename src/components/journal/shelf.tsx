"use client";

import { useMemo, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MagazineCover } from "@/components/journal/magazine";
import type { JournalBook } from "@/components/journal/book-visuals";

/** Frosted, translucent white glass rails. */
const RAILS = [
  { tint: "rgba(255, 255, 255, .2)", edge: "rgba(255, 255, 255, .5)" },
];

function Screw({ className }: { className: string }) {
  return <span aria-hidden className={`absolute top-1/2 size-[9px] -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff,#a8abb0_55%,#6c6f75)] shadow-[0_1px_2px_rgba(0,0,0,.45)] ${className}`} />;
}

function Shelf({ title, books, rail, onOpen }: { title: string; books: { book: JournalBook; index: number }[]; rail: (typeof RAILS)[number]; onOpen: (index: number) => void }) {
  const scroller = useRef<HTMLDivElement>(null);
  const scroll = (direction: number) => scroller.current?.scrollBy({ left: direction * Math.max(240, (scroller.current?.clientWidth ?? 600) * 0.7), behavior: "smooth" });
  return (
    <section className="shelf">
      <div className="mb-5 flex items-baseline justify-between gap-4 px-1">
        <h3 className="text-lg font-medium tracking-tight">{title}</h3>
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <span className="mr-2">{books.length} {books.length === 1 ? "book" : "books"}</span>
          <button type="button" onClick={() => scroll(-1)} aria-label={`Scroll ${title} left`} className="rounded-full p-1 transition-colors hover:bg-foreground/10 hover:text-foreground"><ChevronLeft className="size-4" /></button>
          <button type="button" onClick={() => scroll(1)} aria-label={`Scroll ${title} right`} className="rounded-full p-1 transition-colors hover:bg-foreground/10 hover:text-foreground"><ChevronRight className="size-4" /></button>
        </div>
      </div>
      <div ref={scroller} className="shelf-scroll -mx-2 overflow-x-auto px-2 pt-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="relative flex w-max min-w-full items-end gap-5 pb-9 sm:gap-7">
          {books.map(({ book, index }) => (
            <button key={book.slug} type="button" onClick={() => onOpen(index)} aria-label={`Open ${book.title}`} className="shelf-book group relative z-0 block w-[9.25rem] shrink-0 sm:w-44 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand">
              <MagazineCover book={book} className="shelf-cover aspect-[3/4] w-full" />
            </button>
          ))}
          {/* the rail the books stand in: it covers their lower edge, like acrylic */}
          <span aria-hidden className="pointer-events-none absolute inset-x-[-6px] bottom-0.5 z-10 h-[4.25rem] rounded-[6px] border backdrop-blur-[6px] backdrop-saturate-125" style={{ background: `linear-gradient(180deg, ${rail.edge}, ${rail.tint} 22%, ${rail.tint})`, borderColor: rail.edge, boxShadow: "0 12px 20px -12px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.6), inset 0 -1px 0 rgba(255,255,255,.15)" }}>
            <Screw className="left-3" /><Screw className="right-3" />
          </span>
        </div>
      </div>
    </section>
  );
}

/** Grid view: a bookshelf. Journals are grouped by category, each group standing on its own translucent shelf. */
export function ShelfGrid({ books, onOpen }: { books: JournalBook[]; onOpen: (index: number) => void }) {
  const groups = useMemo(() => {
    const map = new Map<string, { book: JournalBook; index: number }[]>();
    books.forEach((book, index) => {
      const key = book.category || "Journal";
      map.set(key, [...(map.get(key) ?? []), { book, index }]);
    });
    return [...map.entries()];
  }, [books]);
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-14 py-4">
      {groups.map(([title, items], i) => <Shelf key={title} title={title} books={items} rail={RAILS[i % RAILS.length]} onOpen={onOpen} />)}
    </div>
  );
}
