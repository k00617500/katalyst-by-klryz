"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Pause, Play, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MockupDevice, MockupSlide, MockupTheme, ProjectMockups } from "@/lib/project-mockups";

const DEVICE_ORDER: MockupDevice[] = ["desktop", "tablet", "mobile"];
const DEVICE_LABEL: Record<MockupDevice, string> = { desktop: "Desktop", tablet: "Tablet", mobile: "Mobile" };

type Shot = MockupSlide & { device: MockupDevice };

/** Every device's screens for one theme in a single list, taking turns (desktop, tablet, mobile, desktop, ...). */
function mergeShots(mockups: ProjectMockups, theme: MockupTheme): Shot[] {
  const lists = DEVICE_ORDER.map((device) => {
    const set = mockups[device];
    const slides = set?.[theme] ?? set?.[theme === "dark" ? "light" : "dark"] ?? [];
    return slides.map((slide): Shot => ({ ...slide, device }));
  });
  const merged: Shot[] = [];
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let i = 0; i < longest; i++) for (const list of lists) if (list[i]) merged.push(list[i]);
  return merged;
}

/** Slides in the ring. Only about seven are ever visible; the rest wait invisibly on the far side. */
const POOL = 9;
/** Every screen is the same landscape rectangle (the mockup files are 3:2). */
const ASPECT = 2 / 3;
const HOLD_MS = 900;
const GLIDE_MS = 650;
/** How far each neighbour turns away from the viewer (radians), and how far apart the slides sit (in slide widths). */
const TURN = 0.3;
const SPACING = 1.08;

const controlButton = "grid size-10 place-items-center rounded-full bg-muted text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-brand";

const mod = (value: number, size: number) => ((value % size) + size) % size;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
const readTheme = (): MockupTheme => (document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");

function subscribeMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const readReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Glide = { from: number; to: number; start: number; duration: number };
type Drag = { startX: number; startPos: number; moved: boolean; slide: number | null };

/**
 * Auto-looping, pausable carousel of a project's mockups on a curved ring (the centre screen faces you, its neighbours
 * turn away). Mixes the desktop, tablet and mobile screens in one loop and shows the light or dark set to match the site theme.
 */
export function MockupCarousel({ title, mockups }: { title: string; mockups: ProjectMockups }) {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "dark" as MockupTheme);
  const reducedMotion = useSyncExternalStore(subscribeMotion, readReducedMotion, () => false);

  // null = follow the visitor's motion preference; true/false = they pressed play or pause.
  const [userPlaying, setUserPlaying] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(0);
  // Index (within the current set) of the screen shown full-size, or null when the preview is closed.
  const [preview, setPreview] = useState<number | null>(null);

  const items = useMemo(() => mergeShots(mockups, theme), [mockups, theme]);
  const count = items.length;
  const autoplay = (userPlaying ?? !reducedMotion) && count > 1;

  const stageRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const itemsRef = useRef(items);
  const posRef = useRef(0);
  const targetRef = useRef(0);
  const glideRef = useRef<Glide | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const lastMoveRef = useRef(0);
  const sizeRef = useRef(0);
  const dirtyRef = useRef(true);
  const inViewRef = useRef(true);
  const autoplayRef = useRef(autoplay);
  const reducedRef = useRef(reducedMotion);
  const activeRef = useRef(0);

  /** Places every slide on the ring for the current (fractional) position. */
  const render = useCallback(() => {
    const list = itemsRef.current;
    const n = list.length;
    const width = sizeRef.current;
    if (n === 0 || width === 0) return;
    const pos = posRef.current;
    const radius = (SPACING * width) / Math.sin(TURN);
    const farthest = n === 1 ? 0.5 : 2.95;

    slideRefs.current.forEach((el, e) => {
      if (!el) return;
      const j = e + POOL * Math.round((pos - e) / POOL);
      const d = j - pos;
      const distance = Math.abs(d);

      if (el.dataset.j !== String(j)) {
        el.dataset.j = String(j);
        const img = el.firstElementChild as HTMLImageElement | null;
        const item = list[mod(j, n)];
        if (img && item) {
          if (img.getAttribute("src") !== item.src) img.src = item.src;
          img.alt = item.label;
        }
      }

      const turn = clamp(d * TURN, -1.45, 1.45);
      const x = radius * Math.sin(turn);
      const z = radius * (Math.cos(turn) - 1);
      el.style.transform = `translate3d(${x.toFixed(1)}px,0,${z.toFixed(1)}px) rotateY(${((turn * 180) / Math.PI).toFixed(2)}deg)`;
      el.style.zIndex = String(Math.round(100 - distance * 10));
      el.style.opacity = String(clamp(1 - (distance - 2.3) / 0.6, 0, 1));
      el.style.visibility = distance > farthest ? "hidden" : "visible";
      el.setAttribute("aria-hidden", distance < 0.5 ? "false" : "true");
      el.style.cursor = distance < 0.5 ? "zoom-in" : "pointer";
      (el.lastElementChild as HTMLElement | null)?.style.setProperty("opacity", String(Math.min(0.5, distance * 0.2)));
    });
  }, []);

  const glideTo = useCallback((target: number) => {
    const now = performance.now();
    glideRef.current = { from: posRef.current, to: target, start: now, duration: reducedRef.current ? 1 : GLIDE_MS };
    targetRef.current = target;
    lastMoveRef.current = now;
  }, []);

  useEffect(() => {
    autoplayRef.current = autoplay && preview === null;
    reducedRef.current = reducedMotion;
  }, [autoplay, reducedMotion, preview]);

  // New set of screens (theme changed): point every slide at it again.
  useEffect(() => {
    itemsRef.current = items;
    slideRefs.current.forEach((el) => {
      if (el) delete el.dataset.j;
    });
    dirtyRef.current = true;
  }, [items]);

  // Sizes the ring to the available width.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const available = stage.clientWidth;
      // Wider stages show more neighbours, so the centre screen takes a smaller share of the width.
      const share = clamp(0.4 - (available - 700) * 0.000176, 0.27, 0.4);
      const width = available < 700 ? available * 0.72 : Math.min(available * share, 560);
      const height = width * ASPECT;
      sizeRef.current = width;
      stage.style.height = `${Math.round(height + 64)}px`;
      stage.style.perspective = `${Math.round(width * 2.2)}px`;
      slideRefs.current.forEach((el) => {
        if (!el) return;
        el.style.width = `${width}px`;
        el.style.height = `${height}px`;
        el.style.marginLeft = `${-width / 2}px`;
        el.style.marginTop = `${-height / 2}px`;
      });
      dirtyRef.current = true;
      setReady(true);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // Only run while the carousel is on screen.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new IntersectionObserver(([entry]) => {
      inViewRef.current = entry.isIntersecting;
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // The loop: glide between screens, hold, repeat.
  useEffect(() => {
    let frame = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (!inViewRef.current || document.hidden) {
        lastMoveRef.current = now;
        return;
      }
      const glide = glideRef.current;
      if (!glide && !dragRef.current && autoplayRef.current && now - lastMoveRef.current >= HOLD_MS) {
        glideTo(targetRef.current + 1);
      }
      const current = glideRef.current;
      if (current) {
        const t = clamp((now - current.start) / current.duration, 0, 1);
        posRef.current = current.from + (current.to - current.from) * ease(t);
        dirtyRef.current = true;
        if (t >= 1) {
          glideRef.current = null;
          lastMoveRef.current = now;
        }
      }
      if (dirtyRef.current) {
        dirtyRef.current = false;
        render();
        const n = itemsRef.current.length;
        const index = n > 0 ? mod(Math.round(posRef.current), n) : 0;
        if (index !== activeRef.current) {
          activeRef.current = index;
          setActive(index);
        }
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [glideTo, render]);

  // Warm the cache so switching theme never shows an empty frame.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const set of Object.values(mockups)) {
        for (const slides of Object.values(set ?? {})) {
          slides?.forEach((slide) => {
            new Image().src = slide.src;
          });
        }
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [mockups]);

  const step = (by: number) => {
    if (count > 1) glideTo(targetRef.current + by);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const slide = (event.target as HTMLElement).closest<HTMLElement>("[data-slide]");
    dragRef.current = { startX: event.clientX, startPos: posRef.current, moved: false, slide: slide?.dataset.j ? Number(slide.dataset.j) : null };
    glideRef.current = null;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || sizeRef.current === 0) return;
    const dx = event.clientX - drag.startX;
    if (Math.abs(dx) > 6) drag.moved = true;
    if (!drag.moved || count < 2) return;
    posRef.current = drag.startPos - dx / (sizeRef.current * 0.9);
    dirtyRef.current = true;
  };

  const onPointerEnd = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    const centre = Math.round(posRef.current);
    if (drag.moved) {
      if (count > 1) glideTo(centre);
    } else if (drag.slide === null) {
      if (count > 1) glideTo(centre);
    } else if (drag.slide === centre) {
      // A click on the screen in front opens it full-size.
      if (count > 1) glideTo(centre);
      setPreview(mod(centre, count));
    } else if (count > 1) {
      glideTo(drag.slide);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") step(-1);
    else if (event.key === "ArrowRight") step(1);
    else if (event.key === " ") setUserPlaying(!autoplay);
    else return;
    event.preventDefault();
  };

  const current = items[active] ?? items[0];
  const initialIndex = (slot: number) => (slot <= Math.floor(POOL / 2) ? slot : slot - POOL);

  return (
    // data-no-stamps: dragging or swiping the carousel must not trigger the site's cursor-stamp effect.
    <section aria-label={`${title} screens`} data-no-stamps="" className="mt-2">
      <div
        ref={stageRef}
        role="group"
        aria-roledescription="carousel"
        aria-label={`${title} mockups`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        style={{ height: 420 }}
        className={cn(
          "relative w-full cursor-grab touch-pan-y overflow-hidden select-none outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-brand/70 [mask-image:linear-gradient(to_right,transparent,#000_4%,#000_96%,transparent)]",
          "transition-opacity duration-200",
          ready ? "opacity-100" : "opacity-0",
        )}
      >
        {Array.from({ length: POOL }, (_, slot) => {
          const item = items[mod(initialIndex(slot), Math.max(count, 1))];
          return (
            <div
              key={slot}
              ref={(el) => {
                slideRefs.current[slot] = el;
              }}
              data-slide=""
              aria-hidden={slot === 0 ? "false" : "true"}
              className="absolute top-1/2 left-1/2 overflow-hidden rounded-[14px] bg-muted will-change-transform"
              style={{ width: 420, height: 280, marginLeft: -210, marginTop: -140, zIndex: slot === 0 ? 100 : 0, visibility: slot === 0 ? "visible" : "hidden" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- the ring re-points these elements as it turns */}
              {item ? <img src={item.src} alt={item.label} width={1500} height={1000} draggable={false} className="pointer-events-none block size-full object-cover" /> : <span />}
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-background opacity-0" />
            </div>
          );
        })}
      </div>

      <div className="mx-auto mt-5 flex w-full max-w-[1100px] flex-col items-center gap-5 px-6 md:px-10">
        <p aria-live="polite" className="min-h-6 text-center font-space text-sm text-muted-foreground md:text-base">
          {current ? (
            <>
              <span className="text-foreground">{current.label}</span>
              <span className="mx-2" aria-hidden="true">&middot;</span>
              <span>{DEVICE_LABEL[current.device]}</span>
              <span className="mx-2" aria-hidden="true">&middot;</span>
              <span className="font-mono text-xs tabular-nums">{String(active + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}</span>
            </>
          ) : null}
        </p>

        {count > 1 && (
          <div className="flex items-center justify-center gap-2" role="group" aria-label="Carousel controls">
            <button type="button" aria-label="Previous screen" onClick={() => step(-1)} className={controlButton}>
              <ArrowLeft aria-hidden="true" className="size-4" />
            </button>
            <button type="button" aria-label={autoplay ? "Pause auto-play" : "Play auto-play"} aria-pressed={!autoplay} onClick={() => setUserPlaying(!autoplay)} className={controlButton}>
              {autoplay ? <Pause aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-4" />}
            </button>
            <button type="button" aria-label="Next screen" onClick={() => step(1)} className={controlButton}>
              <ArrowRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        )}
      </div>
      {preview !== null && items[preview] ? (
        <Lightbox
          title={title}
          items={items}
          index={preview}
          onClose={() => {
            setPreview(null);
            stageRef.current?.focus();
          }}
          onMove={(by) => {
            setPreview((value) => mod((value ?? 0) + by, count));
            step(by);
          }}
        />
      ) : null}
    </section>
  );
}

/** Full-size view of one screen, with previous / next, thumbnails and keyboard control. */
function Lightbox({ title, items, index, onClose, onMove }: { title: string; items: Shot[]; index: number; onClose: () => void; onMove: (by: number) => void }) {
  const item = items[index];
  const many = items.length > 1;

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (many && event.key === "ArrowRight") onMove(1);
      else if (many && event.key === "ArrowLeft") onMove(-1);
    };
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [many, onClose, onMove]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${title}: ${item.label}`} data-no-stamps="" className="fixed inset-0 z-[200] flex flex-col bg-black/90 backdrop-blur-md" onClick={onClose}>
      <div className="flex items-center justify-between gap-4 px-5 py-4 text-white md:px-8">
        <p className="font-mono text-[11px] tracking-[0.16em] uppercase">
          <span className="text-brand">{title}</span> &middot; {item.label} &middot; {DEVICE_LABEL[item.device]}
          <span className="ml-3 text-white/50">
            {index + 1} / {items.length}
          </span>
        </p>
        <button type="button" onClick={onClose} aria-label="Close preview" autoFocus className="grid size-10 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-brand">
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 md:px-20">
        {/* eslint-disable-next-line @next/next/no-img-element -- full-size preview of a file the page already loaded */}
        <img src={item.src} alt={item.label} draggable={false} onClick={(event) => event.stopPropagation()} className="max-h-full max-w-full rounded-lg object-contain select-none" />
        {many &&
          (
            [
              [-1, "Previous screen", ArrowLeft, "left-3 md:left-6"],
              [1, "Next screen", ArrowRight, "right-3 md:right-6"],
            ] as const
          ).map(([by, label, Icon, place]) => (
            <button
              key={by}
              type="button"
              aria-label={label}
              onClick={(event) => {
                event.stopPropagation();
                onMove(by);
              }}
              className={cn("absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-brand hover:text-brand-foreground focus-visible:outline-2 focus-visible:outline-brand", place)}
            >
              <Icon aria-hidden="true" className="size-5" />
            </button>
          ))}
      </div>
      {many && (
        <div className="flex justify-center gap-2 overflow-x-auto px-4 py-4" onClick={(event) => event.stopPropagation()}>
          {items.map((thumb, i) => (
            <button
              key={thumb.src}
              type="button"
              aria-label={`Show ${thumb.label}`}
              aria-current={i === index}
              onClick={() => onMove(i - index)}
              className={cn("relative h-12 w-[72px] shrink-0 overflow-hidden rounded-md ring-2 transition", i === index ? "ring-brand" : "opacity-50 ring-transparent hover:opacity-100")}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- tiny thumbnail of an already-loaded file */}
              <img src={thumb.src} alt="" draggable={false} className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}
