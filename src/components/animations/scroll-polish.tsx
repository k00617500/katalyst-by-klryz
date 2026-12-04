"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { smoothScroll } from "./smooth-scroll";
import { useDesktop } from "./use-desktop";

const TEXT = "h1, h2, h3, h4, p, li, time, blockquote, figcaption, span.uppercase";
// Live or already-animated text is left alone.
const SKIP = ".sr-only, .archetype-display, .mkb, [aria-live], [role=status], [role=dialog], [data-no-fade]";

/** Fades every line of text in as it appears, and eases mouse-wheel scrolling on desktop. */
export function ScrollPolish() {
  const pathname = usePathname();
  const desktop = useDesktop();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new Set<HTMLElement>();
    const observer = new IntersectionObserver((entries) => {
      let order = 0;
      for (const entry of entries) {
        const element = entry.target as HTMLElement;
        if (entry.isIntersecting && element.dataset.fade === "out") {
          delete element.dataset.fade;
          element.animate([{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }],
            { duration: 450, delay: Math.min(order++, 8) * 25, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" });
        } else if (!entry.isIntersecting) {
          element.dataset.fade = "out";
        }
      }
    });
    const collect = () => {
      document.querySelectorAll<HTMLElement>(`:is(main, footer) :is(${TEXT})`).forEach((element) => {
        if (seen.has(element) || element.closest(SKIP)) return;
        seen.add(element);
        element.dataset.fade = "out";
        observer.observe(element);
      });
    };
    let frame = 0;
    const mutations = new MutationObserver(() => { frame ||= requestAnimationFrame(() => { frame = 0; collect(); }); });
    collect();
    mutations.observe(document.body, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      observer.disconnect();
      seen.forEach((element) => delete element.dataset.fade);
    };
  }, [pathname]);

  useEffect(() => {
    if (!desktop || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let position = 0;
    let previous = 0;
    const stop = () => { cancelAnimationFrame(frame); frame = 0; smoothScroll.target = null; };
    const tick = (now: number) => {
      const target = smoothScroll.target;
      if (target === null) return stop();
      // Frame-rate independent easing.
      position += (target - position) * (1 - Math.exp(-Math.min(64, now - previous) / 65));
      previous = now;
      const done = Math.abs(target - position) < 0.5;
      window.scrollTo({ top: done ? target : position, behavior: "instant" });
      if (done) stop();
      else frame = requestAnimationFrame(tick);
    };
    const onWheel = (event: WheelEvent) => {
      // The horizontal panels claimed it, or it is a zoom, sideways or fine trackpad gesture: stay native.
      if (event.defaultPrevented || event.ctrlKey || event.shiftKey) return stop();
      const delta = event.deltaMode === 1 ? event.deltaY * 40 : event.deltaY;
      if (Math.abs(delta) < 50 || Math.abs(event.deltaX) > Math.abs(delta)) return stop();
      if (document.body.hasAttribute("data-scroll-locked") || document.body.style.overflow === "hidden") return;
      for (let node = event.target as HTMLElement | null; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
        if (node.scrollHeight > node.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(node).overflowY)) return stop();
      }
      event.preventDefault();
      const max = document.documentElement.scrollHeight - window.innerHeight;
      smoothScroll.target = Math.max(0, Math.min(max, (smoothScroll.target ?? window.scrollY) + delta));
      if (!frame) {
        position = window.scrollY;
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointerdown", stop);
    window.addEventListener("keydown", stop);
    return () => {
      stop();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerdown", stop);
      window.removeEventListener("keydown", stop);
    };
  }, [desktop, pathname]);

  return null;
}
