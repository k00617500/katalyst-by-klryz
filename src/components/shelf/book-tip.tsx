"use client";

import { useEffect, useState, type Ref } from "react";
import type { JournalBook } from "@/components/journal/book-visuals";

const NAME = "Klaryze";

/** One invitation per book, picked by its slug so each keeps its own line. */
const LINES: ((title: string, minutes: string) => string)[] = [
  (title) => `Psst… “${title}” is a good one. Click to read ✨`,
  (title, minutes) => `Got ${minutes}? Open “${title}” 📖`,
  (title) => `Pull “${title}” off the shelf, I dare you 👀`,
  (title) => `Click me! “${title}” has a story to tell 💌`,
  (title) => `New favourite? Flip through “${title}” 🌷`,
  (title, minutes) => `“${title}” · ${minutes}. Tap to peek inside ☕`,
];

const lineFor = (book: JournalBook) => {
  let hash = 0;
  for (const c of book.slug) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  // "3 MIN READ" → "3 minutes"
  const count = parseInt(book.readingTime, 10) || 1;
  const minutes = count === 1 ? "a minute" : `${count} minutes`;
  return LINES[hash % LINES.length](book.title, minutes);
};

/** Types the line out, like the cursor on the home page. */
function Typed({ text }: { text: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setInterval(() => setCount((n) => (reduce ? text.length : Math.min(text.length, n + 1))), 62);
    return () => window.clearInterval(timer);
  }, [text]);
  return (
    <span className="mkb-bubble-text">
      {text.slice(0, count)}
      <i />
    </span>
  );
}

/** The named cursor that points at a book. The 3D scene moves the outer element. */
export function BookTip({ book, ref }: { book: JournalBook | null; ref: Ref<HTMLDivElement> }) {
  const text = book ? lineFor(book) : "";
  return (
    <div ref={ref} className="book-tip" style={{ visibility: "hidden" }} aria-hidden>
      {book && (
        <span className="mkb-cursor" data-arrived>
          <span className="mkb-cursor-float">
            <svg viewBox="0 0 24 24"><path d="M3 3 21 10.5 13 13 10.5 21Z" /></svg>
            <span className="mkb-bubble" data-open>
              <span className="mkb-bubble-name">{NAME}</span>
              <Typed key={text} text={text} />
            </span>
          </span>
        </span>
      )}
    </div>
  );
}
