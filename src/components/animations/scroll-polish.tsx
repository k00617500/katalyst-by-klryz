"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { smoothScroll } from "./smooth-scroll";
import { useDesktop } from "./use-desktop";
import { whenReady } from "./ready";

const TEXT = "h1, h2, h3, h4, p, li, dt, dd, time, blockquote, figcaption, label, th, td, span.uppercase";
const MEDIA = "img, video";
// Live, editable or already-animated content is left alone.
const SKIP = ".sr-only, .archetype-display, .mkb, [aria-live], [role=status], [role=dialog], [data-no-fade], [contenteditable=true], .ProseMirror";

const EASE = "cubic-bezier(.16,1,.3,1)";

/** The entrance for each kind of thing: headings unmask, text rises out of a blur, labels slide in, pictures settle. */
function entrance(element: HTMLElement): [Keyframe[], number] {
  if (element.matches(MEDIA)) return [[{ opacity: 0, scale: "1.14", filter: "blur(14px) saturate(.4)" }, { opacity: 1, scale: "1", filter: "blur(0px) saturate(1)" }], 1100];
  // a heading split into words animates itself
  if (element.querySelector("[data-word]")) return [[], 0];
  if (element.matches("h1, h2, h3, h4")) {
    return [[
      { opacity: 0, translate: "0 42px", filter: "blur(14px)", clipPath: "inset(0 0 100% 0)" },
      { opacity: 1, translate: "0 0", filter: "blur(0px)", clipPath: "inset(-30% -10% -30% -10%)" },
    ], 1000];
  }
  if (element.matches("span.uppercase, label, time, th")) return [[{ opacity: 0, translate: "-26px 0", filter: "blur(6px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], 700];
  return [[{ opacity: 0, translate: "0 26px", filter: "blur(10px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], 850];
}

/** Animates every line of text and picture as it appears, and eases mouse-wheel scrolling on desktop. */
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
          const [frames, duration] = entrance(element);
          if (duration) element.animate(frames, { duration, delay: Math.min(order++, 12) * 75, easing: EASE, fill: "backwards" });
        } else if (!entry.isIntersecting) {
          element.dataset.fade = "out";
        }
      }
    });
    let started = false;
    const collect = () => {
      document.querySelectorAll<HTMLElement>(`:is(main, footer) :is(${TEXT}, ${MEDIA})`).forEach((element) => {
        if (seen.has(element) || element.closest(SKIP)) return;
        // icons and avatars are too small to be worth it
        if (element.matches(MEDIA) && element.clientWidth > 0 && element.clientWidth < 64) return;
        seen.add(element);
        element.dataset.fade = "out";
        observer.observe(element);
      });
    };
    let frame = 0;
    const mutations = new MutationObserver(() => { frame ||= requestAnimationFrame(() => { frame = 0; if (started) collect(); }); });
    const cancel = whenReady(() => {
      started = true;
      collect();
      mutations.observe(document.body, { childList: true, subtree: true });
    });
    return () => {
      cancel();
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
