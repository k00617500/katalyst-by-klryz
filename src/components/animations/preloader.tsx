"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { useSound } from "@/components/providers/sound-provider";
import { holdEffects, releaseEffects } from "./ready";

/** Shown one after another while the site loads: English, Spanish, Mandarin, French, Japanese, Korean, German, Italian, Filipino. */
const GREETINGS = [
  "Hello",
  "Holá",
  "你好",
  "Bonjour",
  "こんにちは",
  "안녕하세요",
  "Hallo",
  "Ciao",
  "Kumusta",
];

/** How long each greeting stays on screen (ms). Raise it to slow the whole screen down. */
const STEP_MS = 250;
/** The pause on the last greeting before the screen lifts. */
const LAST_HOLD_MS = 450;
/** The whole loading screen, start to finish. The text stays white, then turns green near the end. */
const TOTAL_MS = GREETINGS.length * STEP_MS + LAST_HOLD_MS;

export function Preloader() {
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const { playGreeting } = useSound();

  useLayoutEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) holdEffects();
    return releaseEffects;
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- respects reduced-motion immediately
      setLoading(false);
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i < GREETINGS.length; i++) {
      timers.push(setTimeout(() => setIndex(i), i * STEP_MS));
    }
    const end = TOTAL_MS;
    timers.push(setTimeout(() => setLoading(false), end));
    // start the page's entrance effects while the screen is fading away
    timers.push(setTimeout(releaseEffects, end + 250));
    return () => timers.forEach(clearTimeout);
  }, []);

  const word = GREETINGS[index];

  // The greetings stay white for the first stretch, then turn the site's green slowly and end fully green,
  // so the last ones are the green ones.
  const progress = useMotionValue(0);
  const green = useTransform(progress, [0, 0.4, 0.9, 1], [0, 0, 1, 1]);
  const tint = useTransform(green, (t) => `color-mix(in srgb, var(--foreground) ${(1 - t) * 100}%, var(--brand) ${t * 100}%)`);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const controls = animate(progress, 1, { duration: TOTAL_MS / 1000, ease: "linear" });
    return () => controls.stop();
  }, [progress]);

  // a soft note for every greeting (silent when muted or while the browser still keeps audio locked)
  const indexRef = useRef(0);
  useEffect(() => {
    indexRef.current = index;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) playGreeting(index, GREETINGS.length);
  }, [index, playGreeting]);

  // Browsers only unlock sound after a click, tap or key press: the first one during the loading screen
  // opens the sound and plays the greeting that is showing, so the notes start right away.
  useEffect(() => {
    const unlock = () => {
      window.setTimeout(() => playGreeting(indexRef.current, GREETINGS.length), 60);
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("keydown", unlock, true);
    };
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("keydown", unlock, true);
    return () => {
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("keydown", unlock, true);
    };
  }, [playGreeting]);

  return (
    <AnimatePresence>
      {loading && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: "easeInOut" }}
        >
          {/* greetings crossfade in the same spot, so the screen is never empty between two of them */}
          <motion.div className="relative h-40 w-full text-center" aria-live="off" style={{ color: tint }}>
            <AnimatePresence>
              <motion.div
                key={index}
                className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.15, ease: "easeInOut" }}
              >
                {/* a bright band of light sweeps across each greeting, on top of a soft glow; all of it follows the text colour */}
                <motion.span
                  dir="auto"
                  className="bg-clip-text text-3xl tracking-wide sm:text-4xl"
                  style={{
                    fontFamily: "var(--font-google-sans), 'Google Sans', sans-serif",
                    WebkitTextFillColor: "transparent",
                    backgroundImage:
                      "linear-gradient(105deg, color-mix(in srgb, currentColor 78%, transparent) 35%, color-mix(in srgb, currentColor 55%, white) 50%, color-mix(in srgb, currentColor 78%, transparent) 65%)",
                    backgroundSize: "300% 100%",
                    filter: "drop-shadow(0 0 16px color-mix(in srgb, currentColor 35%, transparent))",
                  }}
                  initial={{ backgroundPosition: "100% 0%" }}
                  animate={{ backgroundPosition: "0% 0%" }}
                  transition={{ duration: STEP_MS / 1000, ease: "linear" }}
                >
                  {word}
                </motion.span>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
