"use client";

import { useCallback, useEffect, useRef, type CSSProperties } from "react";
import {
  ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Command, FastForward, Hash, LayoutGrid, Lightbulb, Mic, Moon,
  Rewind, Search, SkipForward, Sun, SunDim, Volume1, Volume2, VolumeX, type LucideIcon,
} from "lucide-react";
import { CursorHint } from "@/components/sections/cursor-hint";
import { useSound } from "@/components/providers/sound-provider";

type Key = {
  code: string;
  label?: string;
  top?: string;
  icon?: LucideIcon;
  width?: number;
  tone?: "dark" | "accent";
};

const dark = (code: string, label?: string, width?: number, icon?: LucideIcon): Key => ({ code, label, width, icon, tone: "dark" });
const light = (code: string, label?: string, top?: string): Key => ({ code, label, top });
const letters = (text: string) => text.split("").map((c) => light(`Key${c}`, c));
const fn = (n: number, icon: LucideIcon): Key => ({ code: `F${n}`, label: `F${n}`, icon, tone: n >= 5 && n <= 9 ? "dark" : undefined });

// 75% layout, every row 16 units wide.
const ROWS: Key[][] = [
  [
    { code: "Escape", label: "esc", tone: "accent" },
    ...[SunDim, Sun, LayoutGrid, Search, Mic, Moon, Rewind, SkipForward, FastForward, VolumeX, Volume1, Volume2].map((icon, i) => fn(i + 1, icon)),
    dark("PrintScreen", undefined, 1, Hash), dark("Delete", "del"), dark("Light", undefined, 1, Lightbulb),
  ],
  [
    light("Backquote", "`", "~"),
    ...["!1", "@2", "#3", "$4", "%5", "^6", "&7", "*8", "(9", ")0"].map((pair) => light(`Digit${pair[1]}`, pair[1], pair[0])),
    light("Minus", "-", "_"), light("Equal", "=", "+"), dark("Backspace", "←", 2), dark("PageUp", "pgup"),
  ],
  [
    dark("Tab", "tab", 1.5), ...letters("QWERTYUIOP"), light("BracketLeft", "[", "{"), light("BracketRight", "]", "}"),
    { code: "Backslash", label: "\\", top: "|", width: 1.5, tone: "dark" }, dark("PageDown", "pgdn"),
  ],
  [
    dark("CapsLock", "caps lock", 1.75), ...letters("ASDFGHJKL"), light("Semicolon", ";", ":"), light("Quote", "'", "\""),
    { code: "Enter", label: "return", width: 2.25, tone: "accent" }, dark("Home", "home"),
  ],
  [
    dark("ShiftLeft", "shift", 2.25), ...letters("ZXCVBNM"), light("Comma", ",", "<"), light("Period", ".", ">"), light("Slash", "/", "?"),
    dark("ShiftRight", "shift", 1.75), { code: "ArrowUp", icon: ChevronUp }, dark("End", "end"),
  ],
  [
    dark("ControlLeft", "ctrl", 1.25), dark("AltLeft", "option", 1.25), dark("MetaLeft", undefined, 1.25, Command),
    { code: "Space", width: 6.25 }, dark("MetaRight", undefined, 1, Command), dark("Fn", "fn"), dark("ControlRight", "ctrl"),
    { code: "ArrowLeft", icon: ChevronLeft }, { code: "ArrowDown", icon: ChevronDown }, { code: "ArrowRight", icon: ChevronRight },
  ],
];

const CODES = ROWS.flat().map((key) => key.code);
// The self-typing leaves return alone, so a pressed return always means a new archetype.
const TYPED = CODES.filter((code) => code !== "Enter");
const IDLE_MS = 10_000;
// While a dialog (the typing test) covers the board, it neither types, sounds nor shuffles.
const covered = () => Boolean(document.querySelector('[role="dialog"]'));

export function MechanicalKeyboard({ onEnter }: { onEnter: () => void }) {
  const boardRef = useRef<HTMLDivElement>(null);
  const visible = useRef(false);
  const timers = useRef(new Map<string, number>());
  const { playKey } = useSound();

  const key = useCallback((code: string) => boardRef.current?.querySelector<HTMLElement>(`[data-code="${code}"]`), []);

  const press = useCallback((code: string, volume: number) => {
    const element = key(code);
    if (!element) return;
    element.dataset.down = "true";
    window.clearTimeout(timers.current.get(code));
    timers.current.set(code, window.setTimeout(() => delete element.dataset.down, 130));
    playKey(CODES.indexOf(code), volume);
  }, [key, playKey]);

  // The board types by itself while it is on screen.
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const observer = new IntersectionObserver(([entry]) => { visible.current = entry.isIntersecting; }, { threshold: 0.35 });
    observer.observe(board);
    let timer = 0;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const type = () => {
      if (visible.current && !document.hidden && !covered()) press(TYPED[Math.floor(Math.random() * TYPED.length)], 0.45);
      timer = window.setTimeout(type, 110 + Math.random() * 320);
    };
    if (!reduced) type();
    const pending = timers.current;
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      pending.forEach((id) => window.clearTimeout(id));
    };
  }, [press]);

  // Left alone on this section for 10 seconds, it presses return by itself, and again every 10 seconds.
  useEffect(() => {
    let timer = 0;
    const restart = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (visible.current && !document.hidden && !covered()) { press("Enter", 0.8); onEnter(); }
        restart();
      }, IDLE_MS);
    };
    const events = ["pointermove", "pointerdown", "keydown", "wheel", "scroll", "touchstart"];
    events.forEach((name) => window.addEventListener(name, restart, { passive: true }));
    restart();
    return () => {
      window.clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, restart));
    };
  }, [onEnter, press]);

  // Physical keys press their on-screen twin; Enter also generates.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (!visible.current || event.repeat || covered() || target?.closest("input, textarea, select, [contenteditable=true]")) return;
      const code = event.code === "NumpadEnter" || event.key === "Enter" ? "Enter" : event.code;
      // The physical Enter key always shuffles while the board is on screen, even when a button or link
      // (say, the slide arrow just clicked) still has focus: its own Enter action is cancelled instead.
      if (code === "Enter") event.preventDefault();
      press(code, 1);
      if (code === "Enter") onEnter();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onEnter, press]);

  return (
    <div ref={boardRef} className="mkb" role="group" aria-label="Mechanical keyboard. Press return to generate an archetype">
      <div className="mkb-plate">
        {ROWS.map((row, rowIndex) => (
          <div key={rowIndex} className="mkb-row">
            {row.map(({ code, label, top, icon: Icon, width = 1, tone }) => {
              const enter = code === "Enter";
              return (
                <button
                  key={code}
                  type="button"
                  data-code={code}
                  data-key-sound
                  data-tone={tone}
                  data-enter-key={enter || undefined}
                  tabIndex={enter ? 0 : -1}
                  aria-hidden={enter ? undefined : true}
                  aria-label={enter ? "Generate a Katalyst archetype" : undefined}
                  className="mkb-key"
                  style={{ "--w": width } as CSSProperties}
                  onClick={() => { press(code, 1); if (enter) onEnter(); }}
                >
                  <span className="mkb-cap">
                    {Icon && <Icon aria-hidden />}
                    {top && <span>{top}</span>}
                    {label && <span>{label}</span>}
                  </span>
                  {enter && <CursorHint />}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
