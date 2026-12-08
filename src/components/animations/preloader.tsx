"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { holdEffects, releaseEffects } from "./ready";

export function Preloader() {
  const [loading, setLoading] = useState(true);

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
    const lift = setTimeout(() => setLoading(false), 900);
    // start the page's entrance effects while the screen is fading away
    const release = setTimeout(releaseEffects, 1150);
    return () => { clearTimeout(lift); clearTimeout(release); };
  }, []);

  return (
    <AnimatePresence>
      {loading && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
        >
          <motion.span
            className="px-6 text-center font-mono text-sm tracking-[0.3em] text-muted-foreground uppercase"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            THE KATALYST BY MERYLL KLARYZE
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
