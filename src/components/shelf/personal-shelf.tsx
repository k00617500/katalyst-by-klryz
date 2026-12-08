"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useTheme } from "next-themes";
import { Crown, Lightbulb } from "lucide-react";
import { createShelfScene, type ShelfScene } from "@/lib/shelf/scene";
import type { ChessUI } from "@/lib/shelf/chess-board";
import { Flipbook } from "@/components/journal/magazine";
import type { JournalBook } from "@/components/journal/book-visuals";
import { ChessPanel } from "@/components/shelf/chess-panel";
import { ChessResult } from "@/components/shelf/chess-result";
import { BookTip } from "@/components/shelf/book-tip";
import { cn } from "@/lib/utils";

const chip = "fx-chip inline-flex h-8 items-center gap-1.5 rounded-full border border-border/70 bg-background/80 px-3 text-xs font-medium backdrop-blur transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-brand sm:h-9 sm:text-sm";

/** The red bookcase in 3D: the journal's books, flowers, collectibles, lamps, a clock, a flip calendar and a playable chess board. */
export function PersonalShelf({ books }: { books: JournalBook[] }) {
  const frame = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ShelfScene | null>(null);
  const latest = useRef(books);
  const { resolvedTheme } = useTheme();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [lampOn, setLampOn] = useState(true);
  const [brightness, setBrightness] = useState(1);
  const [chess, setChess] = useState<ChessUI | null>(null);
  const [reading, setReading] = useState<JournalBook | null>(null);
  const [tipSlug, setTipSlug] = useState<string | null>(null);

  // rebuild only when the books themselves change, not on every page refresh
  const signature = books.map((b) => `${b.slug}|${b.title}|${b.coverColor ?? ""}|${b.coverImage ?? ""}`).join("\n");

  useEffect(() => { latest.current = books; });

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const dark = document.documentElement.getAttribute("data-theme") !== "light";
    try {
      scene.current = createShelfScene(el, dark, latest.current, {
        onFocus: setFocused,
        onLamp: setLampOn,
        onChess: setChess,
        onBook: (slug) => setReading(latest.current.find((b) => b.slug === slug) ?? null),
        onTip: setTipSlug,
      });
      queueMicrotask(() => setReady(true));
    } catch {
      queueMicrotask(() => setFailed(true)); // no WebGL
    }
    return () => { scene.current?.dispose(); scene.current = null; };
  }, [signature]);

  useEffect(() => { if (resolvedTheme) scene.current?.setDark(resolvedTheme !== "light"); }, [resolvedTheme, ready]);

  useEffect(() => {
    if (!focused) return;
    // bring the whole board and its panel on screen
    frame.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") scene.current?.exitFocus(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focused]);

  const current = useCallback(() => scene.current, []);
  const tipRef = useCallback((el: HTMLDivElement | null) => { scene.current?.setTip(el); }, []);
  const closeBook = useCallback(() => setReading(null), []);
  useEffect(() => { scene.current?.setPaused(reading !== null); }, [reading]);

  const toggleLamp = () => {
    const s = scene.current;
    if (!s) return;
    const next = !s.lamp.isOn();
    s.lamp.set(next);
    setLampOn(next);
  };

  const dim = (value: number) => {
    setBrightness(value);
    scene.current?.lamp.setBrightness(value);
    setLampOn(true);
  };

  return (
    <div ref={frame} data-no-fade className="mx-auto flex scroll-mt-24 h-[calc(100svh-7rem)] max-h-[860px] min-h-[380px] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-border/60 bg-muted/30 landscape:flex-row">
      <div className="relative min-h-0 min-w-0 flex-1">
        <div ref={host} className="absolute inset-0" role="img" aria-label="An interactive 3D bookcase with the journal's books, flowers, collectibles, lamps, a clock, a calendar and a chess board" />

        {/* every entry stays reachable without the 3D scene: hidden for screen readers and search engines, listed if WebGL fails */}
        <nav aria-label="All journal entries" className={failed ? "absolute inset-0 overflow-auto p-6 text-sm" : "sr-only"}>
          {failed && <p className="mb-4 text-muted-foreground">This device can&apos;t show the 3D shelf, so here are the entries:</p>}
          <ul className="space-y-2">
            {books.map((b) => <li key={b.slug}><Link href={`/journal/${b.slug}`} className="underline underline-offset-4" tabIndex={failed ? 0 : -1}>{b.title}</Link></li>)}
          </ul>
        </nav>
        {!ready && !failed && <p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">Setting up the shelf…</p>}

        {focused && chess?.result && <ChessResult chess={chess} scene={current} />}

        {ready && !focused && !reading && <BookTip ref={tipRef} book={books.find((b) => b.slug === tipSlug) ?? null} />}

        {ready && !focused && (
          <>
            <div className="absolute top-3 right-3 left-3 flex flex-wrap justify-end gap-2">
              <button type="button" className={chip} onClick={toggleLamp} aria-pressed={lampOn}><Lightbulb className="size-4" />Lamp {lampOn ? "on" : "off"}</button>
              <label className={cn(chip, "cursor-pointer hover:bg-background/80 [animation-delay:90ms]")}>
                <span className="sr-only">Lamp brightness</span>
                <input type="range" min={0.25} max={1.5} step={0.05} value={brightness} onChange={(e) => dim(Number(e.target.value))} className="w-14 accent-[#ff9a2e] sm:w-24" />
              </label>
              <button type="button" className={cn(chip, "[animation-delay:180ms]")} onClick={() => scene.current?.focusBoard()}><Crown className="size-4" />Play chess</button>
            </div>
            <p className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-background/75 px-3 py-1.5 text-[11px] text-muted-foreground backdrop-blur">
              Tap a book to read · tap the board to play<span className="max-sm:hidden"> · drag to look around</span>
            </p>
          </>
        )}
      </div>

      {focused && chess && <ChessPanel chess={chess} scene={current} />}
      {reading && createPortal(<Flipbook book={reading} onClose={closeBook} translucent />, document.body)}
    </div>
  );
}
