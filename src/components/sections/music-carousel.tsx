"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Pause, Play } from "lucide-react";
import { GradientOrb } from "@/components/ui/gradient-orb";
import type { ToolkitSong } from "@/data/toolkit-songs";

/** How the orbs sit around the middle one: sideways offset (% of the track width), size and visibility. */
const SLOTS: Record<number, { x: number; scale: number; opacity: number }> = {
  0: { x: 0, scale: 1, opacity: 1 },
  1: { x: 27, scale: 0.68, opacity: 0.9 },
  2: { x: 45, scale: 0.46, opacity: 0.5 },
  3: { x: 56, scale: 0.32, opacity: 0 },
};
/** The look at a fractional distance from the middle, so orbs grow, shrink and fade smoothly as they are dragged past. */
function slotAt(distance: number) {
  const a = Math.min(3, Math.abs(distance));
  const lo = Math.floor(a);
  const t = a - lo;
  const from = SLOTS[lo];
  const to = SLOTS[Math.min(3, lo + 1)];
  const mix = (x: number, y: number) => x + (y - x) * t;
  return { x: Math.sign(distance) * mix(from.x, to.x), scale: mix(from.scale, to.scale), opacity: mix(from.opacity, to.opacity) };
}

/** Pointer travel (px) before a press becomes a swipe rather than a tap. */
const SWIPE_THRESHOLD = 8;

/**
 * The songs as a row of moving gradient orbs: the playing one large in the middle (press it to play or pause),
 * its neighbours smaller and fading toward the edges (press one to play it). Swipe or drag the row to go to other
 * songs — as far as you like in one go; a quick flick carries further. Arrow keys work too.
 */
export function MusicCarousel({ songs, current, isPlaying, onPick, onToggle }: {
  songs: ToolkitSong[];
  current: number;
  isPlaying: boolean;
  onPick: (index: number) => void;
  onToggle: () => void;
}) {
  const count = songs.length;

  const rootRef = useRef<HTMLDivElement>(null);
  // Where a press began, so a drag can follow the finger and then settle on the nearest song.
  const drag = useRef<{ id: number; startX: number; lastX: number; lastT: number; velocity: number; moved: boolean } | null>(null);
  const swiped = useRef(false);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [speed, setSpeed] = useState(0);
  // How far (px) one song is from the next, measured when a press begins.
  const [step, setStep] = useState(100);
  // While dragging, more orbs wait off to the sides so the row never runs out as it is pulled along.
  const reach = Math.min(dragging ? 6 : 3, Math.floor((count - 1) / 2));
  const offsets = Array.from({ length: reach * 2 + 1 }, (_, i) => i - reach);

  const wrap = (index: number) => ((index % count) + count) % count;

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    swiped.current = false;
    setStep((rootRef.current?.clientWidth ?? 400) * (SLOTS[1].x / 100));
    drag.current = { id: event.pointerId, startX: event.clientX, lastX: event.clientX, lastT: event.timeStamp, velocity: 0, moved: false };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.startX;
    if (!d.moved) {
      if (Math.abs(dx) < SWIPE_THRESHOLD) return;
      d.moved = true;
      swiped.current = true;
      rootRef.current?.setPointerCapture(event.pointerId);
      setDragging(true);
    }
    const dt = Math.max(1, event.timeStamp - d.lastT);
    d.velocity = d.velocity * 0.6 + ((event.clientX - d.lastX) / dt) * 0.4;
    d.lastX = event.clientX;
    d.lastT = event.timeStamp;
    setDragX(dx);
    setSpeed(Math.abs(d.velocity));
  };
  const finish = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    if (rootRef.current?.hasPointerCapture(event.pointerId)) rootRef.current.releasePointerCapture(event.pointerId);
    // Where it would land if let go (a flick adds the distance it would still travel), in whole songs.
    const travel = event.clientX - d.startX + d.velocity * 220;
    const steps = -Math.round(travel / step);
    setDragging(false);
    setDragX(0);
    setSpeed(0);
    if (steps !== 0 && event.type === "pointerup") onPick(wrap(current + steps));
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    onPick(wrap(current + (event.key === "ArrowRight" ? 1 : -1)));
  };

  return (
    <div
      ref={rootRef}
      role="group"
      aria-roledescription="carousel"
      aria-label="Songs — swipe or use the arrow keys to change song"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      onKeyDown={onKeyDown}
      // A drag that moved is not a tap on the orb under it.
      onClickCapture={(event) => { if (swiped.current) { swiped.current = false; event.stopPropagation(); event.preventDefault(); } }}
      className="relative mx-auto aspect-[4.1/1] w-full cursor-grab touch-pan-y overflow-hidden select-none [container-type:inline-size] [mask-image:linear-gradient(90deg,transparent,#000_16%,#000_84%,transparent)] active:cursor-grabbing"
    >
      {offsets.map((offset) => {
        const index = wrap(current + offset);
        const song = songs[index];
        const distance = offset + dragX / step;
        const slot = slotAt(distance);
        const middle = offset === 0;
        // A touch of motion blur while moving fast, and the orb nearest the middle is lifted a little.
        const blur = dragging ? Math.min(1.6, speed * 1.1) * Math.min(1, Math.abs(distance) + 0.4) : 0;
        return (
          <button
            key={index}
            type="button"
            tabIndex={Math.abs(offset) > 2 ? -1 : 0}
            aria-hidden={Math.abs(offset) > 2 || undefined}
            aria-label={middle ? (isPlaying ? "Pause this song" : "Play this song") : `Play ${song.title}`}
            onClick={middle ? onToggle : () => onPick(index)}
            draggable={false}
            className="absolute top-1/2 left-1/2 cursor-pointer rounded-full outline-offset-4 focus-visible:outline-2 focus-visible:outline-brand"
            style={{
              transform: `translate(-50%, -50%) translateX(${slot.x}cqw) scale(${slot.scale})`,
              opacity: slot.opacity,
              zIndex: 20 - Math.round(Math.abs(distance) * 2),
              pointerEvents: slot.opacity > 0.05 && Math.abs(offset) <= 3 ? "auto" : "none",
              filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined,
              transition: dragging ? "filter 120ms linear" : "transform 700ms cubic-bezier(.2,1.1,.3,1), opacity 500ms ease, filter 300ms ease",
            }}
          >
            <GradientOrb seed={song.id} cover={song.cover} title={song.title} spinning={middle && isPlaying} size="24cqw" />
            {middle && (
              <span aria-hidden="true" className="absolute inset-0 z-10 grid place-items-center">
                <span className="grid aspect-square w-[26%] min-w-8 place-items-center rounded-full bg-white text-black">
                  {isPlaying ? <Pause className="size-4 fill-current" /> : <Play className="ml-0.5 size-4 fill-current" />}
                </span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
