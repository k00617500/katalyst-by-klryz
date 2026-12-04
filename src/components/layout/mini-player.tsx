"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useDragControls, useMotionValue, useReducedMotion } from "motion/react";
import { ChevronRight, Music2, Pause, Play, Repeat, Shuffle, SkipBack, SkipForward, X } from "lucide-react";
import { useMusic } from "@/components/providers/music-provider";

const COLLAPSED_WIDTH = 60;
const EXPANDED_WIDTH = 304;
const SPRING = { type: "spring", stiffness: 380, damping: 34, mass: 0.9 } as const;

function formatTime(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function Equalizer({ playing }: { playing: boolean }) {
  return (
    <span aria-hidden="true" className="flex h-3 items-end gap-[2px]">
      {[0, 1, 2].map((bar) => (
        <motion.span key={bar} className="w-[2px] rounded-full bg-brand-ink"
          animate={{ height: playing ? ["25%", "100%", "45%", "85%", "30%"] : "25%" }}
          transition={playing ? { duration: 1.1 + bar * 0.2, repeat: Infinity, ease: "easeInOut", delay: bar * 0.12 } : { duration: 0.3 }} />
      ))}
    </span>
  );
}

const iconButton = "inline-flex size-9 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-foreground/10 hover:text-foreground";

/** A small floating "now playing" card that follows visitors around the site while a song is going. */
export function MiniPlayer({ visible }: { visible: boolean }) {
  const { song, started, miniCollapsed: collapsed, setMiniCollapsed: updateCollapsed, isPlaying, positionMs, durationMs, loop, shuffle, togglePlay, dismissPlayer, skipSong, seekToRatio, toggleLoop, toggleShuffle } = useMusic();
  const reduced = useReducedMotion();
  const dragControls = useDragControls();
  const barRef = useRef<HTMLDivElement>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const [width, setWidth] = useState(EXPANDED_WIDTH);
  const [bounds, setBounds] = useState({ left: 0, right: 0, top: 0, bottom: 0 });
  // Where the navbar's music slot is, as an offset from the player's bottom-right resting corner.
  const [home, setHome] = useState<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  // Phones and tablets: while the bubble is dragged, an X circle waits at the bottom centre; dropping on it closes.
  const [target, setTarget] = useState<"hidden" | "shown" | "over">("hidden");
  const playerRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const overTarget = () => {
    const rect = playerRef.current?.getBoundingClientRect();
    if (!rect) return false;
    const dx = rect.left + rect.width / 2 - document.documentElement.clientWidth / 2;
    const dy = rect.top + rect.height / 2 - (window.innerHeight - 50);
    return Math.hypot(dx, dy) < 76;
  };

  useEffect(() => {
    const fit = () => {
      // Fixed `right`/`bottom` are measured from the visible viewport, which excludes the scrollbar.
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      setWidth(Math.min(EXPANDED_WIDTH, vw - 32));
      // Collapsed, the tab may be dragged anywhere on screen (offsets from the bottom-right corner).
      setBounds({ left: -(vw - COLLAPSED_WIDTH - 16), right: 16, top: -(vh - COLLAPSED_WIDTH - 16), bottom: 16 });
      const slot = document.getElementById("mini-player-slot")?.getBoundingClientRect();
      setHome(slot && slot.width > 0 ? { x: slot.left - (vw - COLLAPSED_WIDTH - 16), y: slot.top - (vh - COLLAPSED_WIDTH - 16) } : null);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [collapsed, started]);

  const ratioFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = barRef.current?.getBoundingClientRect();
    return rect ? Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)) : 0;
  };
  const onScrubStart = (event: PointerEvent<HTMLDivElement>) => {
    if (!durationMs) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setScrub(ratioFromPointer(event));
  };
  const onScrubMove = (event: PointerEvent<HTMLDivElement>) => {
    if (scrub !== null) setScrub(ratioFromPointer(event));
  };
  const onScrubEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (scrub === null) return;
    seekToRatio(ratioFromPointer(event));
    setScrub(null);
  };

  const ratio = scrub ?? (durationMs ? Math.min(1, positionMs / durationMs) : 0);
  const shownPosition = scrub !== null ? scrub * durationMs : positionMs;
  const transition = reduced ? { duration: 0 } : SPRING;

  return (
    <>
    {target !== "hidden" && (
      <div aria-hidden="true" className="mini-dismiss" data-over={target === "over" || undefined}>
        <X />
      </div>
    )}
    <motion.div
      ref={playerRef}
      onPointerDown={(event) => { if (collapsed) { dragged.current = false; dragControls.start(event); } }}
      role="region"
      aria-label="Now playing"
      inert={!visible}
      drag={collapsed ? true : "x"}
      dragListener={false}
      dragControls={dragControls}
      dragMomentum={false}
      dragConstraints={collapsed ? bounds : { left: 0, right: 0 }}
      dragElastic={collapsed ? 0.08 : { left: 0.25, right: 0.5 }}
      onDragStart={() => {
        dragged.current = true;
        if (collapsed && window.matchMedia("(pointer: coarse), (max-width: 1023px)").matches) setTarget("shown");
      }}
      onDrag={() => { if (target !== "hidden") setTarget(overTarget() ? "over" : "shown"); }}
      onDragEnd={(_, info) => {
        if (target !== "hidden") {
          setTarget("hidden");
          if (overTarget()) { dismissPlayer(); x.set(0); y.set(0); return; }
        }
        // Expanded, the card only swipes aside to collapse; it always rests in the bottom-right corner.
        if (!collapsed && (info.offset.x > 50 || info.velocity.x > 450)) updateCollapsed(true);
      }}
      initial={false}
      animate={{
        width: collapsed ? COLLAPSED_WIDTH : width,
        height: collapsed ? COLLAPSED_WIDTH : "auto",
        right: 16,
        // Collapsed, it tucks into the navbar's music slot (and can then be dragged anywhere); expanded, it always
        // returns to the bottom-right corner.
        ...(collapsed ? (home ? { x: home.x, y: home.y } : {}) : { x: 0, y: visible ? 0 : 28 }),
        opacity: visible ? 1 : 0,
        borderTopRightRadius: 12,
        borderBottomRightRadius: 12,
        borderTopLeftRadius: 12,
        borderBottomLeftRadius: 12,
      }}
            transition={transition}
      className="group fixed bottom-4 z-[60] overflow-hidden rounded-xl border border-white/30 bg-white/10 shadow-[0_10px_40px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.45),inset_0_-1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl backdrop-saturate-[1.8] backdrop-brightness-110 dark:border-white/15 dark:bg-white/[0.06]"
      style={{ x, y, pointerEvents: visible ? "auto" : "none", touchAction: collapsed ? "none" : undefined }}
    >
      {collapsed && (
        <button
          type="button"
          aria-label="Close the player and stop the music"
          title="Close and stop the music"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => { event.stopPropagation(); dismissPlayer(); }}
          className="absolute top-1 right-1 z-10 grid size-5 place-items-center rounded-full bg-black/75 text-white opacity-0 transition-opacity hover:bg-black focus-visible:opacity-100 group-hover:opacity-100"
        >
          <X className="size-3" aria-hidden="true" />
        </button>
      )}
      <div className="p-2" style={{ width }}>
        <div className="flex items-center gap-3">
          {/* Collapsed, only this cover shows; pressing it opens the player. */}
          <motion.button
            type="button"
            aria-label={collapsed ? "Open the player" : undefined}
            tabIndex={collapsed ? 0 : -1}
            onClick={() => { if (collapsed && !dragged.current) updateCollapsed(false); }}
            animate={collapsed && isPlaying && !reduced ? { scale: [1, 1.05, 1] } : { scale: 1 }}
            transition={collapsed && isPlaying && !reduced ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }}
            whileTap={{ scale: 0.94 }}
            className="relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-xl bg-muted"
            style={{ touchAction: "none" }}
            onPointerDown={() => { dragged.current = false; }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={song.cover || song.id} className="absolute inset-0" initial={{ opacity: 0, scale: 1.12 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
                {song.cover
                  ? <Image src={song.cover} alt={`${song.title} cover art`} width={88} height={88} unoptimized priority className="size-full object-cover" draggable={false} />
                  : <div className="grid size-full place-items-center text-muted-foreground"><Music2 className="size-5" aria-hidden="true" /></div>}
              </motion.div>
            </AnimatePresence>
          </motion.button>

          <div className="min-w-0 flex-1 cursor-grab select-none active:cursor-grabbing" onPointerDown={(event) => { dragged.current = false; dragControls.start(event); }} style={{ touchAction: "none" }}>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div key={song.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
                <div className="flex items-center gap-2">
                  <p className="min-w-0 break-words text-[13px] leading-tight font-semibold">{song.title}</p>
                  <Equalizer playing={isPlaying} />
                </div>
                <p className="mt-0.5 min-w-0 break-words text-xs text-muted-foreground">{song.artist}</p>
              </motion.div>
            </AnimatePresence>
          </div>

          <motion.button type="button" aria-label="Collapse the player to the side" tabIndex={collapsed ? -1 : 0} onClick={() => updateCollapsed(true)}
            whileHover={{ x: 2 }} whileTap={{ scale: 0.85 }}
            className="mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground">
            <ChevronRight className="size-4" aria-hidden="true" />
          </motion.button>
        </div>

        <motion.div inert={collapsed} animate={{ opacity: collapsed ? 0 : 1 }} transition={{ duration: 0.18 }} className="mt-2.5 flex flex-col gap-2.5 px-1 pb-1">
          <div className="flex items-center gap-2">
            <span className="w-8 text-right font-mono text-[10px] text-muted-foreground tabular-nums">{formatTime(shownPosition)}</span>
            <div ref={barRef} role="slider" aria-label="Playback position" aria-valuemin={0} aria-valuemax={durationMs} aria-valuenow={Math.round(shownPosition)} tabIndex={0}
              onPointerDown={onScrubStart} onPointerMove={onScrubMove} onPointerUp={onScrubEnd} onPointerCancel={() => setScrub(null)}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight") seekToRatio(Math.min(1, ratio + 0.05));
                if (event.key === "ArrowLeft") seekToRatio(Math.max(0, ratio - 0.05));
              }}
              className="group relative flex h-5 flex-1 cursor-pointer touch-none items-center">
              <div className="h-1 w-full overflow-hidden rounded-full bg-foreground/15 transition-[height] duration-150 group-hover:h-1.5">
                <div className="h-full rounded-full bg-foreground/80" style={{ width: `${ratio * 100}%`, transition: scrub !== null ? "none" : "width 150ms linear" }} />
              </div>
              <span aria-hidden="true" className={`absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground transition-[opacity,transform] ${scrub !== null ? "scale-125 opacity-100" : "scale-75 opacity-0 group-hover:opacity-100"}`} style={{ left: `${ratio * 100}%` }} />
            </div>
            <span className="w-9 font-mono text-[10px] text-muted-foreground tabular-nums">-{formatTime(durationMs - shownPosition)}</span>
          </div>

          <div className="flex items-center justify-center gap-1.5">
            <motion.button type="button" aria-label={loop ? "Disable loop" : "Loop this song"} aria-pressed={loop} onClick={toggleLoop} whileTap={{ scale: 0.85 }} style={loop ? { color: "var(--brand-ink)" } : undefined} className={iconButton}>
              <Repeat className="size-4" aria-hidden="true" />
            </motion.button>
            <motion.button type="button" aria-label="Previous song" onClick={() => skipSong(-1)} whileTap={{ scale: 0.85, x: -3 }} className={iconButton}>
              <SkipBack className="size-[18px] fill-current" aria-hidden="true" />
            </motion.button>
            <motion.button type="button" aria-label={isPlaying ? "Pause" : "Play"} onClick={togglePlay} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.9 }}
              className="inline-flex size-11 items-center justify-center rounded-full bg-foreground text-background">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={isPlaying ? "pause" : "play"} initial={{ scale: 0.5, opacity: 0, rotate: -40 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} exit={{ scale: 0.5, opacity: 0, rotate: 40 }} transition={{ duration: 0.16 }} className="flex">
                  {isPlaying ? <Pause className="size-5 fill-current" aria-hidden="true" /> : <Play className="ml-0.5 size-5 fill-current" aria-hidden="true" />}
                </motion.span>
              </AnimatePresence>
            </motion.button>
            <motion.button type="button" aria-label="Next song" onClick={() => skipSong(1)} whileTap={{ scale: 0.85, x: 3 }} className={iconButton}>
              <SkipForward className="size-[18px] fill-current" aria-hidden="true" />
            </motion.button>
            <motion.button type="button" aria-label={shuffle ? "Disable smart shuffle" : "Smart shuffle"} aria-pressed={shuffle} onClick={toggleShuffle} whileTap={{ scale: 0.85, rotate: 12 }} style={shuffle ? { color: "var(--brand-ink)" } : undefined} className={iconButton}>
              <Shuffle className="size-4" aria-hidden="true" />
            </motion.button>
          </div>
        </motion.div>
      </div>
    </motion.div>
    </>
  );
}
