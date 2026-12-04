"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, MapPin, X } from "lucide-react";
import { Dialog } from "radix-ui";

export interface CarouselItem {
  title: string;
  date: string;
  place?: string;
  /** Shown only in the modal. */
  details?: ReactNode;
}

/**
 * A fanned deck: the front card carries title, date and place; its neighbours sit tilted behind it.
 * Clicking the front card opens the rest in a small modal, so the page layout never shifts.
 */
export function CardCarousel({ items, label }: { items: CarouselItem[]; label: string }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragX = useRef<number | null>(null);
  const dragged = useRef(false);
  const activeRef = useRef(0);
  const last = items.length - 1;
  const show = (index: number) => {
    activeRef.current = Math.max(0, Math.min(last, index));
    setActive(activeRef.current);
  };

  // Wheel down = next, wheel up = previous. At either end the page scrolls on as usual.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let previous = 0;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const next = activeRef.current + (event.deltaY > 0 ? 1 : -1);
      if (next < 0 || next > last) return;
      event.preventDefault();
      const now = performance.now();
      const sameGesture = now - previous < (Math.abs(event.deltaY) >= 80 ? 110 : 140);
      previous = now;
      if (sameGesture) return;
      activeRef.current = next;
      setActive(next);
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [last]);

  const current = items[active];

  return (
    <div data-no-fade role="group" aria-roledescription="carousel" aria-label={label}
      onKeyDown={(event) => {
        if (open || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
        event.preventDefault();
        show(active + (event.key === "ArrowRight" ? 1 : -1));
      }}>
      <div ref={stageRef} className="deck"
        onPointerDown={(event) => { dragX.current = event.clientX; dragged.current = false; }}
        onPointerUp={(event) => {
          if (dragX.current === null) return;
          const distance = event.clientX - dragX.current;
          dragX.current = null;
          if (Math.abs(distance) < 40) return;
          dragged.current = true;
          show(active - Math.sign(distance));
        }}
        onPointerCancel={() => { dragX.current = null; }}>
        {items.map((item, i) => {
          const offset = i - active;
          const far = Math.abs(offset) > 1;
          return (
            <button key={item.title} type="button" className="deck-card" data-front={offset === 0 || undefined}
              style={{ "--o": Math.max(-2, Math.min(2, offset)), "--a": Math.min(2, Math.abs(offset)), zIndex: 10 - Math.abs(offset) } as CSSProperties}
              data-far={far || undefined} tabIndex={offset === 0 ? 0 : -1} aria-hidden={far || undefined}
              aria-haspopup={offset === 0 ? "dialog" : undefined}
              onClick={() => {
                if (dragged.current) { dragged.current = false; return; }
                if (offset === 0) setOpen(true);
                else show(i);
              }}>
              <span className="deck-date"><CalendarDays className="size-4" aria-hidden />{item.date}</span>
              <span className="deck-title">{item.title}</span>
              {item.place && <span className="deck-place"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />{item.place}</span>}
              <span className="deck-more">View details <ArrowRight className="size-4" aria-hidden /></span>
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex items-center justify-center gap-3">
        <button type="button" className="showcase-control size-11 disabled:opacity-35" aria-label={`${label}: previous`} disabled={active === 0} onClick={() => show(active - 1)}><ArrowLeft className="size-4" /></button>
        <span className="min-w-16 text-center font-mono text-xs text-muted-foreground" aria-live="polite">{active + 1} / {items.length}</span>
        <button type="button" className="showcase-control size-11 disabled:opacity-35" aria-label={`${label}: next`} disabled={active === last} onClick={() => show(active + 1)}><ArrowRight className="size-4" /></button>
      </div>

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm" />
          <Dialog.Content aria-describedby={undefined} className="fixed top-1/2 left-1/2 z-[101] max-h-[80dvh] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-border bg-card p-6 text-card-foreground shadow-2xl">
            <Dialog.Close className="absolute top-4 right-4 cursor-pointer rounded-full border border-border p-2" aria-label="Close"><X className="size-4" /></Dialog.Close>
            <Dialog.Title className="pr-12 font-sans text-xl leading-snug">{current.title}</Dialog.Title>
            <p className="mt-3 flex items-start gap-2 text-sm"><CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden />{current.date}</p>
            {current.place && <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />{current.place}</p>}
            {current.details && <div className="mt-4 space-y-3 border-t border-border pt-4 text-sm leading-relaxed">{current.details}</div>}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
