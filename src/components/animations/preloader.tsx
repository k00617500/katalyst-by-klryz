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
  const { prepareSound, playGreeting, locked } = useSound();
  /** False until audio has had its chance to wake up; the greetings start counting from then. */
  const [ready, setReady] = useState(false);
  /** Goes up when the greetings start over because sound only became available part-way through. */
  const [run, setRun] = useState(0);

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
    let cancelled = false;
    void prepareSound().then(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, [prepareSound]);

  // Each greeting is timed from the moment the one before it appeared, so a busy page can never squeeze two
  // greetings (and their notes) together.
  useEffect(() => {
    if (!ready || !loading) return;
    const last = index === GREETINGS.length - 1;
    const timer = setTimeout(() => (last ? setLoading(false) : setIndex(index + 1)), last ? STEP_MS + LAST_HOLD_MS : STEP_MS);
    return () => clearTimeout(timer);
  }, [ready, loading, index, run]);

  // start the page's entrance effects while the screen is fading away
  useEffect(() => {
    if (loading) return;
    const timer = setTimeout(releaseEffects, 250);
    return () => clearTimeout(timer);
  }, [loading]);

  const word = GREETINGS[index];

  // The greetings stay white for the first stretch, then turn the site's green (a deeper one in light mode) slowly and end fully green,
  // so the last ones are the green ones.
  const progress = useMotionValue(0);
  const green = useTransform(progress, [0, 0.4, 0.9, 1], [0, 0, 1, 1]);
  const tint = useTransform(green, (t) => `color-mix(in srgb, var(--foreground) ${(1 - t) * 100}%, var(--greeting-green) ${t * 100}%)`);
  useEffect(() => {
    if (!ready || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    progress.set(0);
    const controls = animate(progress, 1, { duration: TOTAL_MS / 1000, ease: "linear" });
    return () => controls.stop();
  }, [progress, ready, run]);

  // A soft note for every greeting. If the browser keeps audio locked, the visitor's first tap, click or key press
  // opens it (see the sound provider) and the greetings start over from "Hello", so every one of them is heard.
  const missedRef = useRef(false);
  useEffect(() => {
    if (!ready || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!playGreeting(index, GREETINGS.length)) missedRef.current = true;
  }, [ready, index, run, playGreeting]);
  useEffect(() => {
    if (locked || !loading || !missedRef.current) return;
    missedRef.current = false;
    setIndex(0);
    setRun((count) => count + 1);
  }, [locked, loading]);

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
          <motion.div className="relative h-40 w-full max-w-3xl text-center sm:h-48" aria-live="off" style={{ color: tint }}>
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
                  className="bg-clip-text text-[clamp(1.875rem,9vw,2.25rem)] tracking-normal sm:text-5xl lg:text-6xl"
                  style={{
                    // the main-heading pixel font; scripts it has no glyphs for (Chinese, Japanese, Korean) fall through to Google Sans and the system font
                    fontFamily: "var(--font-geist-pixel), var(--font-google-sans), 'Google Sans', sans-serif",
                    fontWeight: 400,
                    fontSynthesis: "none",
                    WebkitTextFillColor: "transparent",
                    backgroundImage:
                      "linear-gradient(105deg, color-mix(in srgb, currentColor 78%, transparent) 35%, color-mix(in srgb, currentColor 55%, var(--greeting-shine)) 50%, color-mix(in srgb, currentColor 78%, transparent) 65%)",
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
