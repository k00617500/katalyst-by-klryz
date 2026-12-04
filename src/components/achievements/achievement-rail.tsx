"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useDesktop } from "@/components/animations/use-desktop";

/**
 * Desktop: the block pins under the header and the two rows of cards glide sideways as the page scrolls
 * (down moves forward, up moves back). Elsewhere the cards simply stack.
 */
export function AchievementRail({ children }: { children: ReactNode }) {
  const desktop = useDesktop();
  const outerRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const sticky = stickyRef.current;
    const track = trackRef.current;
    if (!desktop || !outer || !sticky || !track) return;
    let distance = 0;
    let top = 0;
    const paint = () => {
      const travelled = Math.max(0, Math.min(distance, top - outer.getBoundingClientRect().top));
      track.style.transform = `translate3d(${-travelled}px,0,0)`;
    };
    const layout = () => {
      top = document.querySelector("header")?.offsetHeight ?? 80;
      distance = Math.max(0, track.scrollWidth - sticky.clientWidth);
      sticky.style.top = `${top}px`;
      sticky.style.height = `${window.innerHeight - top}px`;
      outer.style.height = `${window.innerHeight - top + distance}px`;
      paint();
    };
    // Tabbing to an off-screen card scrolls the page far enough to show it.
    const onFocus = (event: FocusEvent) => {
      sticky.scrollLeft = 0;
      const card = event.target as HTMLElement;
      window.scrollTo({ top: outer.getBoundingClientRect().top + window.scrollY - top + Math.min(distance, card.offsetLeft) });
    };
    outer.dataset.rail = "true";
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
      delete outer.dataset.rail;
      outer.style.height = sticky.style.top = sticky.style.height = track.style.transform = "";
    };
  }, [desktop]);

  return (
    <section ref={outerRef} className="ac-rail" aria-label="All achievements">
      <div ref={stickyRef} className="ac-sticky">
        <div ref={trackRef} className="ac-track">{children}</div>
      </div>
    </section>
  );
}
