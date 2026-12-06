"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

const LEAVE_MS = 220;

/**
 * Page and section transitions: every page fades in when it opens and fades out before the next one loads, and each
 * section fades in as it scrolls into view and fades away as it leaves. Sections inside the sideways-scrolling
 * panels are left to that layout.
 */
export function PageFx() {
  const pathname = usePathname();
  const router = useRouter();

  // Fade the new page in.
  useEffect(() => {
    const main = document.querySelector("main");
    if (!main) return;
    main.classList.remove("fx-page-out");
    main.classList.remove("fx-page-in");
    void main.offsetWidth;
    main.classList.add("fx-page-in");
    const timer = window.setTimeout(() => main.classList.remove("fx-page-in"), 700);
    return () => window.clearTimeout(timer);
  }, [pathname]);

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
        observer.observe(section);
      });
    };
    scan();
    const mutations = new MutationObserver(() => scan());
    const main = document.querySelector("main");
    if (main) mutations.observe(main, { childList: true, subtree: true });
    return () => { observer.disconnect(); mutations.disconnect(); };
  }, [pathname]);

  return null;
}
