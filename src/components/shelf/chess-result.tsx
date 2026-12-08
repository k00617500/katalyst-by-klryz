"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Eye, RotateCcw } from "lucide-react";
import type { ShelfScene } from "@/lib/shelf/scene";
import type { ChessUI } from "@/lib/shelf/chess-board";

const ENDINGS = {
  win: { glyph: "♔", title: "You win! 🎉", line: "Beautifully played. The computer's king has nowhere to go." },
  loss: { glyph: "♚", title: "You lose", line: "The computer got your king this time. Rematch?" },
  draw: { glyph: "½", title: "It's a draw", line: "Neither side could finish it. Go again?" },
} as const;

const CONFETTI = ["#800020", "#ffb703", "#1e3b2f", "#ff5d8f", "#4ea8de", "#f1e9da"];
// fixed pseudo-random spread, so a re-render never reshuffles the pieces mid-fall
const confetti = Array.from({ length: 90 }, (_, i) => ({
  left: `${(i * 61) % 100}%`,
  background: CONFETTI[i % CONFETTI.length],
  animationDelay: `${((i * 37) % 90) / 100}s`,
  "--drift": `${((i * 53) % 160) - 80}px`,
  "--spin": `${((i * 97) % 900) - 450}deg`,
}));

const button = "inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const quiet = `${button} border border-border/80 hover:bg-foreground/10`;

/** The card over the board when a game ends. It waits a moment, so the last move is seen landing first. */
export function ChessResult({ chess, scene }: { chess: ChessUI; scene: () => ShelfScene | null }) {
  const [phase, setPhase] = useState<"waiting" | "open" | "hidden">("waiting");
  const again = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setPhase("open"), 900);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => { if (phase === "open") again.current?.focus({ preventScroll: true }); }, [phase]);

  if (!chess.result || !chess.side || phase !== "open") return null;
  const ending = ENDINGS[chess.result];
  // the status line already says why a drawn game stopped
  const heading = chess.result === "draw" ? chess.status : "Checkmate!";

  return (
    <div
      className="absolute inset-0 z-10 grid place-items-center overflow-y-auto bg-black/35 p-3 backdrop-blur-[2px] animate-in fade-in duration-300"
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setPhase("hidden"); } }}
    >
      {chess.result === "win" && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {confetti.map((style, i) => <span key={i} className="fx-confetti" style={style as React.CSSProperties} />)}
        </div>
      )}
      <div role="alertdialog" aria-labelledby="chess-ending" aria-describedby="chess-ending-line" className="w-full max-w-xs relative rounded-3xl border border-border/70 bg-background p-5 text-center shadow-2xl animate-in zoom-in-90 duration-300">
        <p className="text-5xl leading-none" aria-hidden="true">{ending.glyph}</p>
        <p className="mt-2 text-xs font-semibold tracking-[0.22em] text-brand-ink uppercase">{heading}</p>
        <h3 id="chess-ending" className="mt-1 text-3xl font-semibold tracking-tight">{ending.title}</h3>
        <p id="chess-ending-line" className="mt-1.5 text-sm text-muted-foreground">{ending.line}</p>
        <div className="mt-4 grid gap-2">
          <button ref={again} type="button" className={`${button} bg-foreground text-background hover:bg-foreground/85`} onClick={() => scene()?.chess.start(chess.side!)}><RotateCcw className="size-4" />Play again</button>
          <button type="button" className={quiet} onClick={() => scene()?.chess.newGame()}><ArrowLeftRight className="size-4" />Switch side</button>
          <button type="button" className={quiet} onClick={() => setPhase("hidden")}><Eye className="size-4" />See the board</button>
        </div>
      </div>
    </div>
  );
}
