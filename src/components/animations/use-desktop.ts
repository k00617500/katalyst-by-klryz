"use client";

import { useSyncExternalStore } from "react";

// Desktops and tablets get the sideways-scrolling layout. Phones, in portrait or landscape (too narrow or too short),
// keep their normal vertical scroll.
export const DESKTOP_QUERY = "(min-width: 1024px) and (hover: hover) and (pointer: fine), (min-width: 700px) and (min-height: 600px)";

function subscribe(listener: () => void) {
  const media = window.matchMedia(DESKTOP_QUERY);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

export function useDesktop() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(DESKTOP_QUERY).matches, () => false);
}
