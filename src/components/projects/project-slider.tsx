"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ProjectCard } from "@/components/projects/project-card";
import type { Project } from "@/types/project";

/**
 * Desktop gallery: three projects at a time. The block pins under the header and the cards glide sideways
 * as the page scrolls (down moves forward, up moves back). Dragging and the buttons scroll the page too,
 * so the page position is the only thing that decides which cards show.
 */
export function ProjectSlider({ projects }: { projects: Project[] }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [edges, setEdges] = useState({ start: true, end: false });

  // The page position at which the first card is in place.
  const origin = () => {
    const outer = outerRef.current;
    const sticky = stickyRef.current;
    return outer && sticky ? outer.getBoundingClientRect().top + window.scrollY - parseFloat(sticky.style.top || "0") : 0;
  };
  const move = (direction: number) => {
    const track = trackRef.current;
    const card = track?.firstElementChild as HTMLElement | null;
    if (!track || !card) return;
    const step = card.offsetWidth + parseFloat(getComputedStyle(track).columnGap || "0");
    const index = Math.round(track.scrollLeft / step) + direction;
    const left = Math.max(0, Math.min(track.scrollWidth - track.clientWidth, index * step));
    window.scrollTo({ top: origin() + left, behavior: "smooth" });
  };

  useEffect(() => {
    const outer = outerRef.current;
    const sticky = stickyRef.current;
    const track = trackRef.current;
    if (!outer || !sticky || !track) return;
    let distance = 0;
    let top = 0;
    const paint = () => {
      const travelled = Math.max(0, Math.min(distance, top - outer.getBoundingClientRect().top));
      track.scrollLeft = travelled;
      const start = travelled < 2;
      const end = travelled > distance - 2;
      setEdges((previous) => (previous.start === start && previous.end === end ? previous : { start, end }));
    };
    const layout = () => {
      const header = document.querySelector("header")?.offsetHeight ?? 80;
      const room = window.innerHeight - header - 24;
      // On short screens the whole block shrinks so a pinned card is never cut off.
      sticky.style.zoom = "";
      sticky.style.zoom = String(Math.min(1, room / sticky.offsetHeight));
      const height = sticky.getBoundingClientRect().height;
      top = header + Math.max(12, (window.innerHeight - header - height) / 2);
      distance = Math.max(0, track.scrollWidth - track.clientWidth);
      const zoom = Number(sticky.style.zoom) || 1;
      sticky.style.top = `${top / zoom}px`;
      outer.style.height = `${height + distance}px`;
      paint();
    };
    // Tabbing to an off-screen card scrolls the page far enough to show it.
    const onFocus = (event: FocusEvent) => {
      const card = (event.target as HTMLElement).closest<HTMLElement>(".project-slider > *");
      if (card) window.scrollTo({ top: origin() + Math.min(distance, card.offsetLeft - track.offsetLeft) });
    };
    layout();
    const resize = new ResizeObserver(layout);
    resize.observe(track);
    window.addEventListener("resize", layout);
    window.addEventListener("scroll", paint, { passive: true });
    track.addEventListener("focusin", onFocus);
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", layout);
      window.removeEventListener("scroll", paint);
      track.removeEventListener("focusin", onFocus);
    };
  }, [projects]);

  const release = () => { drag.current = null; delete trackRef.current?.dataset.dragging; };

  return (
    <div ref={outerRef}>
      <div ref={stickyRef} className="sticky">
        <div
          ref={trackRef}
          className="project-slider"
          role="group"
          aria-label="Projects"
          onDragStart={(event) => event.preventDefault()}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            suppressClick.current = false;
            drag.current = { x: event.clientX, y: window.scrollY, moved: false };
          }}
          onPointerMove={(event) => {
            const state = drag.current;
            if (!state) return;
            const distance = event.clientX - state.x;
            if (!state.moved) {
              if (Math.abs(distance) < 6) return;
              state.moved = true;
              suppressClick.current = true;
              event.currentTarget.dataset.dragging = "true";
              event.currentTarget.setPointerCapture(event.pointerId);
            }
            const start = origin();
            const end = start + event.currentTarget.scrollWidth - event.currentTarget.clientWidth;
            window.scrollTo({ top: Math.max(start, Math.min(end, state.y - distance)), behavior: "instant" });
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onClickCapture={(event) => {
            if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false; }
          }}
        >
          {projects.map((project) => <ProjectCard key={project.slug} project={project} />)}
        </div>
        <div className="mt-6 flex items-center gap-2">
          <button type="button" className="showcase-control size-12 disabled:opacity-35" aria-label="Previous projects" disabled={edges.start} onClick={() => move(-1)}><ArrowLeft className="size-4" /></button>
          <button type="button" className="showcase-control size-12 disabled:opacity-35" aria-label="Next projects" disabled={edges.end} onClick={() => move(1)}><ArrowRight className="size-4" /></button>
        </div>
      </div>
    </div>
  );
}
