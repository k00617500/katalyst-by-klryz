"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Menu, Repeat, Shuffle, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollReveal } from "@/components/animations/scroll-reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useSound } from "@/components/providers/sound-provider";
import { MusicCarousel } from "@/components/sections/music-carousel";
import { toolkitItems } from "@/data/toolkit";
import { useMusic, type SpotifyEmbedController, type SpotifyIframeApi } from "@/components/providers/music-provider";

const PLAYLIST_URL = "https://open.spotify.com/playlist/37i9dQZF1DXe3Jzj3uus9u?theme=0";

const NOTE_FLASH_MS = 130;
const TOOLKIT_KEYS = [
  ..."QWERTYUIOP".split("").map((c) => `Key${c}`), "BracketLeft",
  ..."ASDFGHJKL".split("").map((c) => `Key${c}`), "Semicolon", "Quote",
  ..."ZXCVBNM".split("").map((c) => `Key${c}`), "Comma", "Period", "Slash", "ShiftRight",
];
function SpotifyPlaylistPicker({ api, onSelect }: { api?: SpotifyIframeApi; onSelect: (id: string) => void }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!api || !host) return;
    const target = document.createElement("div");
    host.replaceChildren(target);
    let controller: SpotifyEmbedController | undefined;
    let closed = false;
    let handedOff = false;

    api.createController(target, { url: PLAYLIST_URL, width: "100%", height: 640 }, (embed) => {
      if (closed) { embed.destroy(); return; }
      controller = embed;
      host.querySelector("iframe")?.setAttribute("title", "Viral Hits Philippines — full Spotify playlist");

      const handOff = (uri: string) => {
        if (closed || handedOff) return;
        const match = /^spotify:track:([a-zA-Z0-9]{22})$/.exec(uri);
        if (!match) return;
        handedOff = true;
        embed.pause();
        onSelect(match[1]);
      };

      embed.addListener("playback_started", ({ data }) => handOff(data.playingURI));
      embed.addListener("playback_update", ({ data }) => {
        if (!data.isPaused && !data.isBuffering && data.position > 0) handOff(data.playingURI);
      });
    });

    return () => {
      closed = true;
      controller?.destroy();
    };
  }, [api, onSelect]);

  return <div ref={hostRef} className="h-[640px] max-h-[calc(94dvh-8.5rem)] overflow-hidden rounded-xl [&>iframe]:block [&>iframe]:border-0" />;
}

function randomTileIndex(previous: number | null) {
  const tileCount = toolkitItems.length;
  if (tileCount <= 1) return 0;
  if (previous === null) return Math.floor(Math.random() * tileCount);
  const index = Math.floor(Math.random() * (tileCount - 1));
  return index >= previous ? index + 1 : index;
}

export function ToolkitSection() {
  const { enabled, toggle, playKey } = useSound();
  const {
    songs, song, currentSongIndex, isPlaying, loop, shuffle, playlistApi,
    togglePlay, skipSong, toggleLoop, toggleShuffle, pickSong, pickSpotifyTrack: playSpotifyTrack,
    setPanelVisible, hooksRef, lastPlaybackRef, playingRef, playRequestedRef,
  } = useMusic();
  const [pickerOpen, setPickerOpen] = useState(false);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const activeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tileRefs = useRef<(HTMLDivElement | null)[]>([]);
  const activeTileRef = useRef<HTMLDivElement | null>(null);
  const previousTileRef = useRef<number | null>(null);

  const clearActiveTile = useCallback(() => {
    if (activeTimeoutRef.current) clearTimeout(activeTimeoutRef.current);
    activeTimeoutRef.current = null;
    activeTileRef.current?.classList.remove("is-active");
    activeTileRef.current = null;
  }, []);

  // The player itself lives in the site-wide MusicProvider; this section only reacts to it with tile flashes.
  useEffect(() => {
    hooksRef.current = {
      onSongLoad: () => { previousTileRef.current = null; },
      onStop: clearActiveTile,
    };
    return () => { hooksRef.current = {}; };
  }, [hooksRef, clearActiveTile]);

  // While this panel is on screen the floating mini player stays out of the way.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const observer = new IntersectionObserver(([entry]) => setPanelVisible(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(panel);
    return () => { observer.disconnect(); setPanelVisible(false); };
  }, [setPanelVisible]);

  const flashBeat = useCallback(() => {
    if (!playRequestedRef.current) return;
    const playback = lastPlaybackRef.current;
    // Spotify's progress events can lag the audio. An audible beat can still light a tile
    // while the current track's last reported state says it is playing.
    if (!playingRef.current && (!playback || playback.isPaused || playback.isBuffering || playback.position === 0 ||
      (playback.duration > 0 && playback.position >= playback.duration))) return;
    const index = randomTileIndex(previousTileRef.current);
    const tile = tileRefs.current[index];
    if (!tile) return;
    previousTileRef.current = index;
    clearActiveTile();
    tile.classList.add("is-active");
    activeTileRef.current = tile;
    activeTimeoutRef.current = setTimeout(clearActiveTile, NOTE_FLASH_MS);
  }, [clearActiveTile]);

  // The tiles flash in time with the song, paced by its tempo, on every device.
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = Math.round(60000 / song.bpm);
    const id = setInterval(flashBeat, intervalMs);
    return () => clearInterval(id);
  }, [isPlaying, song.bpm, flashBeat]);

  const hitTile = useCallback((index: number, click: boolean) => {
    if (playingRef.current || playRequestedRef.current) return;
    playKey(index + 1, click ? 1 : 0.45);
  }, [playKey]);

  // Physical keys press the tile in the same spot on a QWERTY board: Q…[ is the top row, A…' the middle, Z…/ and right shift the bottom.
  useEffect(() => {
    const grid = tileRefs.current[0]?.parentElement;
    if (!grid) return;
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.4 });
    observer.observe(grid);
    const timers = new Map<number, number>();
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (!visible || event.ctrlKey || event.metaKey || event.altKey || target?.closest("input, textarea, select, [contenteditable=true]")) return;
      const index = TOOLKIT_KEYS.indexOf(event.code);
      const tile = tileRefs.current[index];
      if (index < 0 || !tile) return;
      tile.classList.add("is-active");
      window.clearTimeout(timers.get(index));
      timers.set(index, window.setTimeout(() => { if (activeTileRef.current !== tile) tile.classList.remove("is-active"); }, NOTE_FLASH_MS));
      if (!event.repeat) hitTile(index, true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      observer.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [hitTile]);

  const pickSpotifyTrack = useCallback((id: string) => {
    playSpotifyTrack(id);
    setPickerOpen(false);
  }, [playSpotifyTrack]);

  useEffect(() => () => {
    clearActiveTile();
  }, [clearActiveTile]);

  return (
    <section id="toolkit" className="toolkit-section container-page section-y scroll-mt-24 border-t border-border/60">
      <div className="flex flex-col items-start gap-10 lg:flex-row lg:items-center lg:justify-between">
        <ScrollReveal>
          <SectionHeading
            eyebrow="Stack"
            title="The Katalyst Toolkit"
            description="The languages, frameworks, and tools I reach for most — I love jamming to music while I build, so hover or hit play to hear them come alive."
          />
        </ScrollReveal>

        <ScrollReveal y={0} className="relative isolate w-full shrink-0 lg:w-[380px]">
          <div ref={panelRef} className="music-panel relative z-10 rounded-2xl border border-border bg-background px-4 pt-3 pb-3.5">
            <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-0.5">
              <button
                type="button"
                aria-label="Browse the full playlist"
                onClick={() => setPickerOpen(true)}
                className="inline-flex size-7 items-center justify-center rounded-full text-muted-foreground"
              >
                <Menu className="size-[15px]" />
              </button>
              <button
                type="button"
                aria-label={enabled ? "Mute interface sounds" : "Enable interface sounds"}
                aria-pressed={enabled}
                onClick={toggle}
                className="inline-flex size-7 items-center justify-center rounded-full text-muted-foreground"
              >
                {enabled ? <Volume2 className="size-[15px]" /> : <VolumeX className="size-[15px]" />}
              </button>
            </div>

            <MusicCarousel songs={songs} current={currentSongIndex} isPlaying={isPlaying} onPick={pickSong} onToggle={togglePlay} />

            <div key={song.id} className="song-swap mt-1 min-w-0 text-center">
              <p className="min-w-0 truncate font-space text-sm font-medium text-foreground">{song.title}</p>
              <p className="min-w-0 truncate font-mono text-[11px] text-muted-foreground">{song.artist}</p>
            </div>

            <div className="mt-3 flex items-center justify-center gap-5">
              <button
                type="button"
                aria-label={loop ? "Disable loop" : "Loop this song"}
                aria-pressed={loop}
                onClick={toggleLoop}
                style={loop ? { color: "var(--brand-ink)" } : undefined}
                className="music-control size-7 text-muted-foreground"
              >
                <Repeat className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label="Previous song"
                onClick={() => skipSong(-1)}
                className="music-control size-7 text-muted-foreground"
              >
                <SkipBack className="size-3.5 fill-current" />
              </button>
              <button
                type="button"
                aria-label="Next song"
                onClick={() => skipSong(1)}
                className="music-control size-7 text-muted-foreground"
              >
                <SkipForward className="size-3.5 fill-current" />
              </button>
              <button
                type="button"
                aria-label={shuffle ? "Disable smart shuffle" : "Smart shuffle"}
                aria-pressed={shuffle}
                onClick={toggleShuffle}
                style={shuffle ? { color: "var(--brand-ink)" } : undefined}
                className="music-control size-7 text-muted-foreground"
              >
                <Shuffle className="size-3.5" />
              </button>
            </div>
          </div>
        </ScrollReveal>
      </div>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="flex max-h-[94dvh] w-[calc(100%-2rem)] flex-col overflow-y-auto sm:max-w-xl md:p-6">
          <DialogHeader className="pr-8">
            <DialogTitle>Viral Hits Philippines</DialogTitle>
            <DialogDescription className="sr-only">Pick a track to play it on the site.</DialogDescription>
          </DialogHeader>

          <div className="min-w-0 space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Full playlist on Spotify
            </p>
            <SpotifyPlaylistPicker api={playlistApi} onSelect={pickSpotifyTrack} />
          </div>
        </DialogContent>
      </Dialog>

      <ScrollReveal
        y={0}
        className={cn(
          "toolkit-grid mt-8 overflow-hidden rounded-lg border-t border-l border-border",
          isPlaying && "is-playing",
        )}
      >
        {toolkitItems.map((item, index) => {
          const Icon = item.icon;
          const isAdaptive = item.color === "adaptive";
          return (
            <div
              key={item.name}
              ref={(tile) => { tileRefs.current[index] = tile; }}
              className="toolkit-tile group relative flex min-w-0 flex-col items-center justify-center gap-1 border-r border-b border-border bg-background px-1 sm:gap-2 sm:px-2"
              style={{ "--tool-color": isAdaptive ? "var(--foreground)" : item.color } as CSSProperties}
              onMouseEnter={() => hitTile(index, false)}
              onClick={() => hitTile(index, true)}
            >
              <Icon
                className="size-4 text-muted-foreground/60 grayscale sm:size-6 lg:size-7"
              />
              <span className="min-w-0 break-words font-space text-[9px] text-muted-foreground sm:text-xs">
                {item.name}
              </span>
            </div>
          );
        })}
      </ScrollReveal>
    </section>
  );
}
