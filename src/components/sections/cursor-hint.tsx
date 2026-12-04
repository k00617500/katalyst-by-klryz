"use client";

import { useEffect, useRef, useState } from "react";

const NAME = "Klaryze";

/**
 * A visitor-style cursor that glides onto the key it points at: first just a name tag,
 * then the tag opens into a message that types itself out.
 */
export function CursorHint() {
  const ref = useRef<HTMLSpanElement>(null);
  const [message, setMessage] = useState("Hi! Press return to know why I'm the Katalyst 👋");
  const [arrived, setArrived] = useState(false);
  const [typed, setTyped] = useState(0);
  const letters = Array.from(message);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      if (window.matchMedia("(hover: none)").matches) setMessage((text) => text.replace("Press", "Tap"));
      setArrived(true);
      observer.disconnect();
    });
    if (ref.current?.parentElement) observer.observe(ref.current.parentElement);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!arrived || typed >= letters.length) return;
    const instant = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The first wait covers the glide in, while only the name shows.
    const timer = window.setTimeout(() => setTyped(instant ? letters.length : typed + 1), typed === 0 ? 1100 : 45);
    return () => window.clearTimeout(timer);
  }, [arrived, typed, letters.length]);

  return (
    <span ref={ref} className="mkb-cursor" data-arrived={arrived || undefined} aria-hidden>
      <span className="mkb-cursor-float">
        <svg viewBox="0 0 24 24"><path d="M3 3 21 10.5 13 13 10.5 21Z" /></svg>
        <span className="mkb-bubble" data-open={typed > 0 || undefined}>
          <span className="mkb-bubble-name">{NAME}</span>
          {typed > 0 && <span className="mkb-bubble-text">{letters.slice(0, typed).join("")}<i /></span>}
        </span>
      </span>
    </span>
  );
}
