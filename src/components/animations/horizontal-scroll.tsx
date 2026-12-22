"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ScrollTrigger, registerGsap } from "@/components/providers/gsap-provider";
import { smoothScroll } from "./smooth-scroll";
import { useDesktop } from "./use-desktop";

registerGsap();

const DURATION = 420;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);

// Lets a scrollable box under the cursor (a long list, an embed) use the wheel before the panels do.
function scrollsInside(target: EventTarget | null, delta: number, stop: HTMLElement) {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== stop && node !== document.body) {
    const { overflowY } = getComputedStyle(node);
    if (/(auto|scroll)/.test(overflowY) && node.scrollHeight > node.clientHeight + 1) {
      if (delta > 0 ? node.scrollTop + node.clientHeight < node.scrollHeight - 1 : node.scrollTop > 0) return true;
    }
    node = node.parentElement;
  }
  return false;
}

/**
 * On desktop and tablet the children become full-screen panels: the block sticks under the header and each wheel step
 * swipes to the next (down) or previous (up) panel. Everywhere else the children flow as usual — the wrappers
 * are `display: contents`, so switching never remounts them.
 * While the current panel holds a `[data-hs-lock]` element (a game in progress), wheel, keys and swipes stay put.
 * Dispatch an `hs:lock` event from it to line its panel up.
 */
export function HorizontalScroll({ children, header, label }: { children: ReactNode; header?: ReactNode; label: string }) {
  const desktop = useDesktop();
  const outerRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const goRef = useRef<(index: number) => void>(() => {});
  const [index, setIndex] = useState(0);
  const [count, setCount] = useState(Children.count(children));

  useEffect(() => {
    const outer = outerRef.current;
    const sticky = stickyRef.current;
    const view = viewRef.current;
    const track = trackRef.current;
    if (!desktop || !outer || !sticky || !view || !track) return;

    let panels: HTMLElement[] = [];
    let top = 0;
    let step = 1;
    let frame = 0;
    let animation = 0;
    let target: number | null = null;
    let lastWheel = 0;
    let lastStep = 0;
    let heading = 0;
    let layoutFrame = 0;

    const headerHeight = () => document.querySelector("header")?.offsetHeight ?? 80;
    const start = () => outer.getBoundingClientRect().top + window.scrollY - top;
    const end = () => start() + step * Math.max(0, panels.length - 1);
    const current = () => Math.max(0, Math.min(panels.length - 1, Math.round((window.scrollY - start()) / step)));

    const locked = () => {
      const lock = track.querySelector("[data-hs-lock]");
      const y = window.scrollY;
      return !!lock && y >= start() - 2 && y <= end() + 2 && !!panels[current()]?.contains(lock);
    };

    const paint = () => {
      frame = 0;
      const position = Math.max(0, Math.min(panels.length - 1, (window.scrollY - start()) / step));
      track.style.transform = `translate3d(${-position * view.clientWidth}px,0,0)`;
      setIndex(Math.round(position));
    };
    const schedule = () => { frame ||= requestAnimationFrame(paint); };

    const layout = () => {
      layoutFrame = 0;
      top = headerHeight();
      const height = window.innerHeight - top;
      step = Math.round(height * 0.9);
      sticky.style.top = `${top}px`;
      sticky.style.height = `${height}px`;
      const all = Array.from(track.children) as HTMLElement[];
      // Seasonal sections render nothing for most of the year; they get no panel.
      panels = all.filter((panel) => {
        const empty = !panel.firstElementChild?.firstElementChild;
        panel.style.display = empty ? "none" : "";
        return !empty;
      });
      for (const panel of panels) {
        const fit = panel.firstElementChild as HTMLElement;
        // Anything taller than the screen is scaled down so the whole panel is visible at once.
        const scale = Math.min(1, view.clientHeight / Math.max(1, fit.offsetHeight));
        fit.style.transform = scale < 1 ? `scale(${scale})` : "";
      }
      outer.style.height = `${height + step * Math.max(0, panels.length - 1)}px`;
      setCount(panels.length);
      paint();
    };
    const relayout = () => { layoutFrame ||= requestAnimationFrame(layout); };

    const go = (next: number, instant = false) => {
      heading = Math.max(0, Math.min(panels.length - 1, next));
      const to = start() + step * heading;
      const from = window.scrollY;
      const began = performance.now();
      cancelAnimationFrame(animation);
      target = to;
      const tick = (now: number) => {
        const t = instant ? 1 : Math.min(1, (now - began) / DURATION);
        window.scrollTo({ top: from + (to - from) * ease(t), behavior: "instant" });
        if (t < 1) animation = requestAnimationFrame(tick);
        else target = null;
      };
      animation = requestAnimationFrame(tick);
    };
    goRef.current = go;

    const onWheel = (event: WheelEvent) => {
      if (event.defaultPrevented || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX) || panels.length < 2) return;
      if (document.body.hasAttribute("data-scroll-locked") || document.body.style.overflow === "hidden") return;
      if (event.target instanceof Element && event.target.closest('[role="dialog"]')) return;
      const delta = event.deltaMode === 1 ? event.deltaY * 40 : event.deltaY;
      if (locked()) {
        if (!scrollsInside(event.target, delta, outer)) event.preventDefault();
        return;
      }
      const y = smoothScroll.target ?? window.scrollY;
      const from = start();
      const to = end();
      const entering = (delta > 0 && y < from - 2 && y + delta >= from) || (delta < 0 && y > to + 2 && y + delta <= to);
      const pinned = y >= from - 2 && y <= to + 2;
      if (!entering && !pinned && target === null) return;
      if (pinned && scrollsInside(event.target, delta, outer)) return;
      // Leaving past the first or last panel hands the wheel back to the page.
      if (pinned && target === null && ((delta > 0 && y >= to - 2) || (delta < 0 && y <= from + 2))) return;

      event.preventDefault();
      const now = performance.now();
      // A mouse wheel click answers almost at once, even mid-swipe. Trackpad momentum keeps firing small
      // deltas, so those wait for a short pause and never skip panels.
      const notch = Math.abs(delta) >= 80;
      const blocked = notch ? now - lastStep < 160 : now - lastWheel < 120 || target !== null;
      lastWheel = now;
      if (blocked) return;
      lastStep = now;
      if (entering && target === null) go(delta > 0 ? 0 : panels.length - 1);
      else go((target === null ? current() : heading) + (delta > 0 ? 1 : -1));
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const sideways = event.key === "ArrowLeft" || event.key === "ArrowRight";
      // Keys that would scroll the page, and so slide the panels, do nothing mid-game.
      const scrolls = sideways || ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(event.key)
        || (event.key === " " && !(event.target instanceof Element && event.target.closest("button")));
      const hold = scrolls && locked();
      if (!sideways && !hold) return;
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [role="slider"], [role="radiogroup"], [role="dialog"]')) return;
      const y = window.scrollY;
      if (y < start() - 2 || y > end() + 2) return;
      event.preventDefault();
      if (!hold) go(current() + (event.key === "ArrowRight" ? 1 : -1));
    };
    const onLock = (event: Event) => {
      const at = panels.findIndex((panel) => panel.contains(event.target as Node));
      if (at >= 0) go(at, true);
    };
    const onTouchMove = (event: TouchEvent) => {
      if (locked() && !scrollsInside(event.target, 1, outer) && !scrollsInside(event.target, -1, outer)) event.preventDefault();
    };

    const show = (id: string, instant: boolean) => {
      const element = id && document.getElementById(id);
      if (!element || !track.contains(element)) return false;
      const at = panels.findIndex((panel) => panel.contains(element));
      if (at < 0) return false;
      go(at, instant);
      return true;
    };
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href*="#"]') : null;
      if (!link || link.pathname !== location.pathname) return;
      if (show(link.hash.slice(1), false)) event.preventDefault();
    };
    // Keyboard users tabbing into an off-screen panel bring it into view.
    const onFocus = (event: FocusEvent) => {
      view.scrollLeft = 0;
      const element = event.target as HTMLElement;
      if (!element.matches(":focus-visible")) return;
      const at = panels.findIndex((panel) => panel.contains(element));
      if (at >= 0 && at !== current()) go(at);
    };

    // Touch screens: a sideways swipe turns one panel, and an up or down swipe settles on a panel once it stops.
    let touch: { x: number; y: number; scroll: number; own: boolean } | null = null;
    let from: number | null = null;
    let settleTimer = 0;
    const settle = () => {
      window.clearTimeout(settleTimer);
      if (from === null || touch) return;
      settleTimer = window.setTimeout(() => {
        const began = from;
        from = null;
        const y = window.scrollY;
        if (began === null || target !== null || y <= start() + 2 || y >= end() - 2) return;
        const position = (y - start()) / step;
        go(y > began ? Math.ceil(position - 0.12) : Math.floor(position + 0.12));
      }, 140);
    };
    const onTouchStart = (event: TouchEvent) => {
      window.clearTimeout(settleTimer);
      cancelAnimationFrame(animation);
      target = null;
      const { clientX: x, clientY: y } = event.touches[0];
      // Things that are swiped or dragged themselves keep their own gesture.
      const own = event.target instanceof Element && !!event.target.closest('input, textarea, select, canvas, [role="slider"], [role="dialog"], .deck, .project-slider, .showcase-carousel, .pb-arcade');
      touch = { x, y, scroll: window.scrollY, own };
      from = window.scrollY;
    };
    const onTouchEnd = (event: TouchEvent) => {
      const began = touch;
      touch = null;
      if (!began) return;
      const dx = event.changedTouches[0].clientX - began.x;
      const dy = event.changedTouches[0].clientY - began.y;
      const pinned = began.scroll >= start() - 2 && began.scroll <= end() + 2;
      if (locked()) from = null;
      else if (pinned && !began.own && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        from = null;
        go(Math.round((began.scroll - start()) / step) + (dx < 0 ? 1 : -1));
      } else settle();
    };

    outer.dataset.horizontal = "true";
    layout();
    const resize = new ResizeObserver(relayout);
    resize.observe(view);
    Array.from(track.children).forEach((panel) => panel.firstElementChild && resize.observe(panel.firstElementChild));
    const mutations = new MutationObserver(relayout);
    mutations.observe(track, { childList: true, subtree: true });
    window.addEventListener("resize", relayout);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("scroll", settle, { passive: true });
    outer.addEventListener("touchstart", onTouchStart, { passive: true });
    outer.addEventListener("touchmove", onTouchMove, { passive: false });
    outer.addEventListener("touchend", onTouchEnd, { passive: true });
    outer.addEventListener("touchcancel", onTouchEnd, { passive: true });
    // On document so this runs before the page-wide smooth scrolling on window.
    document.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    track.addEventListener("focusin", onFocus);
    track.addEventListener("hs:lock", onLock);
    // Reveal animations further down measured the page before this block grew.
    const refresh = window.setTimeout(() => { ScrollTrigger.refresh(); show(location.hash.slice(1), true); }, 200);

    return () => {
      window.clearTimeout(refresh);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(animation);
      cancelAnimationFrame(layoutFrame);
      resize.disconnect();
      mutations.disconnect();
      window.removeEventListener("resize", relayout);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("scroll", settle);
      window.clearTimeout(settleTimer);
      outer.removeEventListener("touchstart", onTouchStart);
      outer.removeEventListener("touchmove", onTouchMove);
      outer.removeEventListener("touchend", onTouchEnd);
      outer.removeEventListener("touchcancel", onTouchEnd);
      document.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
      track.removeEventListener("focusin", onFocus);
      track.removeEventListener("hs:lock", onLock);
      delete outer.dataset.horizontal;
      outer.style.height = "";
      sticky.style.top = "";
      sticky.style.height = "";
      track.style.transform = "";
      for (const panel of Array.from(track.children) as HTMLElement[]) {
        panel.style.display = "";
        (panel.firstElementChild as HTMLElement).style.transform = "";
      }
      requestAnimationFrame(() => ScrollTrigger.refresh());
    };
  }, [desktop]);

  return (
    <div ref={outerRef} className="hs" role="region" aria-label={label}>
      <div ref={stickyRef} className="hs-sticky">
        {header}
        <div ref={viewRef} className="hs-view">
          <div ref={trackRef} className="hs-track">
            {Children.toArray(children).map((child, i) => (
              <div key={i} className="hs-panel">
                <div className="hs-fit">{child}</div>
              </div>
            ))}
          </div>
        </div>
        {desktop && count > 1 && (
          <div className="hs-controls">
            <button type="button" className="showcase-control size-10" aria-label={`${label}: previous`} disabled={index <= 0} onClick={() => goRef.current(index - 1)}><ArrowLeft className="size-4" /></button>
            <button type="button" className="showcase-control size-10" aria-label={`${label}: next`} disabled={index >= count - 1} onClick={() => goRef.current(index + 1)}><ArrowRight className="size-4" /></button>
            <span className="font-mono text-xs text-muted-foreground">{index + 1} / {count}</span>
          </div>
        )}
      </div>
    </div>
  );
}
