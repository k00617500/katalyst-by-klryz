"use client";

import { useEffect, useRef } from "react";
import { ArrowLeftRight, RotateCcw, Undo2, X } from "lucide-react";
import type { ShelfScene } from "@/lib/shelf/scene";
import type { ChessUI } from "@/lib/shelf/chess-board";
import { cn } from "@/lib/utils";

const PROMOTIONS = [
  { type: "q", label: "Queen", glyph: "♛" },
  { type: "r", label: "Rook", glyph: "♜" },
  { type: "b", label: "Bishop", glyph: "♝" },
  { type: "n", label: "Knight", glyph: "♞" },
] as const;

const SIDES = [
  { color: "w", name: "White", note: "You move first", glyph: "♔" },
  { color: "b", name: "Black", note: "Computer opens", glyph: "♚" },
] as const;

const button = "inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full border border-border/70 px-3 text-xs font-medium whitespace-nowrap transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-brand disabled:pointer-events-none disabled:opacity-40";

/** The game's controls. It sits beside the board (below it on a tall screen), never on top of it. */
export function ChessPanel({ chess, scene }: { chess: ChessUI; scene: () => ShelfScene | null }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [chess.history.length]);

  const rows: { n: number; w: string; b?: string }[] = [];
  chess.history.forEach((san, i) => { if (i % 2 === 0) rows.push({ n: i / 2 + 1, w: san }); else rows[rows.length - 1].b = san; });

  return (
    <aside aria-label="Chess game" className="flex h-[34%] min-h-48 shrink-0 flex-col gap-2 border-t border-border/60 bg-background p-3 landscape:h-auto landscape:min-h-0 landscape:w-52 landscape:border-t-0 landscape:border-l md:landscape:w-64">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p aria-live="polite" className={cn("text-sm font-medium", chess.over && "text-brand-ink", chess.check && !chess.over && "text-red-500")}>{chess.status}</p>
          <p className="truncate text-[11px] text-muted-foreground" title={chess.opening ?? undefined}>{chess.opening ?? "Medium level · your own game"}</p>
        </div>
        <button type="button" onClick={() => scene()?.exitFocus()} aria-label="Leave the board" className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground"><X className="size-4" /></button>
      </div>

      {!chess.side ? (
        <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-2 overflow-y-auto landscape:grid-cols-1">
          {SIDES.map((s) => (
            <button key={s.color} type="button" onClick={() => scene()?.chess.start(s.color)} className="flex items-center gap-3 rounded-xl border border-border/70 p-3 text-left transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-brand">
              <span className="text-3xl leading-none" aria-hidden="true">{s.glyph}</span>
              <span><span className="block text-sm font-medium">Play {s.name}</span><span className="block text-[11px] text-muted-foreground">{s.note}</span></span>
            </button>
          ))}
        </div>
      ) : (
        <>
          {chess.promotion && (
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Promote the pawn to">
              {PROMOTIONS.map((p) => (
                <button key={p.type} type="button" aria-label={p.label} onClick={() => scene()?.chess.promote(p.type)} className="grid h-10 place-items-center rounded-lg bg-foreground/[.07] text-2xl transition-colors hover:bg-foreground/15">{p.glyph}</button>
              ))}
            </div>
          )}
          <ol ref={list} className="min-h-0 flex-1 overflow-y-auto rounded-xl bg-foreground/[.04] p-2 font-mono text-xs [scrollbar-width:thin]">
            {rows.length === 0 && <li className="p-1 text-muted-foreground">Tap a piece, then a square.</li>}
            {rows.map((r) => (
              <li key={r.n} className="grid grid-cols-[1.75rem_1fr_1fr] gap-1 px-1 py-0.5"><span className="text-muted-foreground">{r.n}.</span><span>{r.w}</span><span>{r.b ?? ""}</span></li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className={button} disabled={!chess.canUndo} onClick={() => scene()?.chess.undo()}><Undo2 className="size-3.5" />Undo</button>
            <button type="button" className={button} onClick={() => scene()?.chess.start(chess.side!)}><RotateCcw className="size-3.5" />Restart</button>
            <button type="button" className={button} onClick={() => scene()?.chess.newGame()}><ArrowLeftRight className="size-3.5" />Switch side</button>
          </div>
        </>
      )}
    </aside>
  );
}
