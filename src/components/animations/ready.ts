/** Entrance effects wait for the loading screen to lift, or they would all play unseen behind it. */
export const READY_EVENT = "katalyst-ready";
const BOOTING = "data-booting";

export const holdEffects = () => document.documentElement.setAttribute(BOOTING, "");

export function releaseEffects() {
  document.documentElement.removeAttribute(BOOTING);
  window.dispatchEvent(new Event(READY_EVENT));
}

export const isBooting = () => typeof document !== "undefined" && document.documentElement.hasAttribute(BOOTING);

/** Runs now, or as soon as the loading screen lifts. Returns a cancel function. */
export function whenReady(run: () => void) {
  if (!isBooting()) {
    run();
    return () => {};
  }
  window.addEventListener(READY_EVENT, run, { once: true });
  return () => window.removeEventListener(READY_EVENT, run);
}
