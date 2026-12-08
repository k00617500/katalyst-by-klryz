"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { whenReady } from "./ready";

const LEAVE_MS = 160;

/** Buttons and links answer every press with a ring that spreads from the pointer. */
function ripple(event: PointerEvent) {
  const target = event.target instanceof Element ? event.target.closest("button, a, [role=button], [role=tab], summary") : null;
  if (!target || (target as HTMLButtonElement).disabled) return;
  const ring = document.createElement("span");
  ring.className = "fx-ripple";
  ring.setAttribute("aria-hidden", "true");
  ring.style.left = `${event.clientX}px`;
  ring.style.top = `${event.clientY}px`;
  document.body.appendChild(ring);
  ring.addEventListener("animationend", () => ring.remove(), { once: true });
  window.setTimeout(() => ring.remove(), 900);
}

/**
 * Page and section transitions: the old page fades, the new one rises into focus, and each section and card animates
 * as it scrolls into view and leaves. Sections inside the sideways-scrolling panels are left to that layout.
 */
export function PageFx() {
  const pathname = usePathname();
  const router = useRouter();

  // Bring the new page into focus.
  useEffect(() => {
    const main = document.querySelector("main");
    if (!main) return;
    main.classList.remove("fx-page-out", "fx-page-in");
    let timer = 0;
    const cancel = whenReady(() => {
      void main.offsetWidth;
      main.classList.add("fx-page-in");
      timer = window.setTimeout(() => main.classList.remove("fx-page-in"), 1000);
    });
    return () => { cancel(); window.clearTimeout(timer); };
  }, [pathname]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.addEventListener("pointerdown", ripple, true);
    return () => document.removeEventListener("pointerdown", ripple, true);
  }, []);

  // Fade the current page out, then navigate.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a") : null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      const main = document.querySelector("main");
      if (!main) return;
      event.preventDefault();
      event.stopPropagation();
      main.classList.add("fx-page-out");
      window.setTimeout(() => router.push(url.pathname + url.search + url.hash), LEAVE_MS);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  // Sections fade in and out with the scroll.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new WeakSet<Element>();
    const cancels: (() => void)[] = [];
    // hidden at once, revealed when the loading screen has lifted
    const watch = (by: IntersectionObserver, element: HTMLElement, kind: "fx" | "pop") => {
      element.dataset[kind] = "out";
      cancels.push(whenReady(() => by.observe(element)));
    };
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const element = entry.target as HTMLElement;
        element.dataset.fx = entry.isIntersecting ? "in" : "out";
      }
    }, { rootMargin: "-6% 0px -6% 0px" });
    const scan = () => {
      document.querySelectorAll("main section").forEach((section) => {
        if (seen.has(section) || section.closest(".hs, [data-no-fx]")) return;
        seen.add(section);
        watch(observer, section as HTMLElement, "fx");
      });
    };
    // Cards and boxes with text: fade and pop subtly as they enter and leave.
    const popped = new WeakSet<Element>();
    const popObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) (entry.target as HTMLElement).dataset.pop = entry.isIntersecting ? "in" : "out";
    }, { rootMargin: "-4% 0px -4% 0px" });
    const CARD = "article, [class*='rounded'][class*='border'], [class*='rounded'][class*='bg-']";
    const SKIP = ".hs, [data-no-fx], .toolkit-grid, .flipbook, [role=dialog], header, footer, button, a, label, input, textarea, select, .mag-cover, .spine-item, .folder, svg, canvas";
    const scanCards = () => {
      document.querySelectorAll<HTMLElement>(`main :is(${CARD})`).forEach((card) => {
        if (popped.has(card)) return;
        popped.add(card);
        if (card.closest(SKIP) || card.parentElement?.closest(`:is(${CARD})`) || (card.textContent ?? "").trim().length < 4) return;
        const rect = card.getBoundingClientRect();
        if (rect.width < 80 || rect.height < 36 || getComputedStyle(card).position === "fixed") return;
        // cards side by side arrive one after another
        card.style.transitionDelay = `${(Array.from(card.parentElement?.children ?? []).indexOf(card) % 6) * 80}ms`;
        watch(popObserver, card, "pop");
      });
    };
    scan(); scanCards();
    let pending = 0;
    const mutations = new MutationObserver(() => { cancelAnimationFrame(pending); pending = requestAnimationFrame(() => { scan(); scanCards(); }); });
    const main = document.querySelector("main");
    if (main) mutations.observe(main, { childList: true, subtree: true });
    return () => { cancels.forEach((cancel) => cancel()); observer.disconnect(); popObserver.disconnect(); mutations.disconnect(); cancelAnimationFrame(pending); };
  }, [pathname]);

  return null;
}
