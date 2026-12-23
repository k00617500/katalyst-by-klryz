"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Maximize2, Pause, Play, Volume2, VolumeX, X } from "lucide-react";
import { nootStack } from "@/data/noot-stack";

// The 55-second launch film comes in two cuts: 16:9 for landscape screens, 9:16 for portrait ones.
const FILM = {
  landscape: { src: "/videos/noot/noot-landscape-v12.mp4", poster: "/videos/noot/noot-landscape-v12.jpg" },
  portrait: { src: "/videos/noot/noot-portrait-v12.mp4", poster: "/videos/noot/noot-portrait-v12.jpg" },
};
const TITLE = "Noot launch video";
const PORTRAIT = "(orientation: portrait)";
const REDUCED = "(prefers-reduced-motion: reduce)";

/** A media query as state. `undefined` on the server, so only the matching film is ever downloaded. */
function useMediaQuery(query: string) {
  return useSyncExternalStore<boolean | undefined>(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => undefined,
  );
}

const CONTROL = "grid size-10 place-items-center rounded-full bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a8d63a]";

/** Full-screen player with sound. Escape, the cross or a click outside closes it. */
function Preview({ film, onClose }: { film: (typeof FILM)["landscape"]; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={TITLE} className="fixed inset-0 z-[200] flex flex-col bg-black/90 backdrop-blur-md" onClick={onClose}>
      <div className="flex items-center justify-between gap-4 px-5 py-4 text-white md:px-8">
        <p className="font-mono text-[11px] tracking-[0.16em] uppercase">
          <span className="text-[#a8d63a]">Noot</span> · Launch video
        </p>
        <button type="button" onClick={onClose} aria-label="Close video" className="grid size-10 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20">
          <X className="size-5" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-2 md:p-6">
        <video src={film.src} poster={film.poster} controls autoPlay playsInline className="max-h-full max-w-full rounded-xl" onClick={(event) => event.stopPropagation()} />
      </div>
    </div>,
    document.body,
  );
}

/** The film in the card: plays muted while on screen, with buttons for pause, sound and full screen. */
function Film({ film, autoPlay, stopped, onExpand }: { film: (typeof FILM)["landscape"]; autoPlay: boolean; stopped: boolean; onExpand: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [wanted, setWanted] = useState(autoPlay);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    // A blocked autoplay just leaves the poster and the play button.
    if (wanted && visible && !stopped) video.play().catch(() => {});
    else video.pause();
  }, [wanted, visible, stopped]);

  const toggleSound = () => {
    const video = ref.current;
    if (!video) return;
    if (muted) {
      video.currentTime = 0; // hear the film from its first line
      video.muted = false;
      setWanted(true);
      video.play().catch(() => {});
    } else video.muted = true;
    setMuted(!muted);
  };

  return (
    <>
      <video
        ref={ref}
        src={film.src}
        poster={film.poster}
        aria-label={TITLE}
        muted
        loop
        playsInline
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onClick={onExpand}
        className="absolute inset-0 size-full cursor-zoom-in object-cover"
      />
      <div className="absolute right-3 bottom-3 flex gap-2">
        <button type="button" onClick={() => setWanted(!playing)} aria-label={playing ? "Pause video" : "Play video"} className={CONTROL}>
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        <button type="button" onClick={toggleSound} aria-label={muted ? "Play with sound" : "Mute video"} className={CONTROL}>
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>
        <button type="button" onClick={onExpand} aria-label="Watch full screen" className={CONTROL}>
          <Maximize2 className="size-4" />
        </button>
      </div>
    </>
  );
}

/** The logos of everything Noot is built with: white at rest; hovering (or tapping) one shows its brand color and name. */
function Stack() {
  return (
    <div className="noot-hero-copy">
      <p className="font-mono text-[10px] tracking-[0.18em] text-[var(--hero-muted)] uppercase">Built with</p>
      <ul className="noot-stack mt-3">
        {nootStack.map(({ name, icon: Icon, color }) => (
          // Brands whose own color is black or white stay white.
          <li key={name} tabIndex={0} className="noot-tile" style={{ "--brand": color === "adaptive" ? "#fff" : color } as CSSProperties}>
            <Icon aria-hidden className="size-[52%]" />
            <span className="noot-tile-name">{name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Projects page "Highlights": the Noot card, its launch video beside (or above) its tech stack. */
export function NootHighlights() {
  const portrait = useMediaQuery(PORTRAIT);
  const reduced = useMediaQuery(REDUCED);
  const [preview, setPreview] = useState(false);
  const film = portrait === undefined ? null : FILM[portrait ? "portrait" : "landscape"];

  return (
    <section aria-labelledby="highlights-title" className="noot-highlights border-t border-border/60 py-14">
      <div className="container-page">
        <p className="font-mono text-[11px] tracking-[0.18em] text-brand-ink uppercase">Highlights</p>
        <h2 id="highlights-title" className="mt-2 text-3xl font-medium tracking-tight text-foreground md:text-4xl">
          See what I&apos;m building right now.
        </h2>

        <div className="noot-hero-card relative mt-8 overflow-hidden rounded-3xl">
          <h3 className="sr-only">Noot</h3>
          <div className="noot-hero-media overflow-hidden rounded-2xl bg-black">
            {film && <Film key={film.src} film={film} autoPlay={!reduced} stopped={preview} onExpand={() => setPreview(true)} />}
          </div>
          <Stack />
        </div>
      </div>

      {preview && film && <Preview film={film} onClose={() => setPreview(false)} />}
    </section>
  );
}
