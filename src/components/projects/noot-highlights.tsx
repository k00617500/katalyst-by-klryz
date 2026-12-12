"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight, Expand, Mic, X } from "lucide-react";
import { cn } from "@/lib/utils";

const NOOT_URL = "https://noot-main.vercel.app";
const ARTICLE = "/projects/noot";
const STACK = ["TypeScript", "Next.js", "React", "Tailwind CSS", "Supabase", "PostgreSQL", "Capacitor"];
const DIR = "/images/projects/noot/highlights";

/**
 * Noot product shots. Each exists twice: the app in dark mode on a dark studio backdrop (site in dark mode) and the app
 * in light mode on its light backdrop (site in light mode). 2000 px sources from noot-launch/mockups, served at q90.
 */
const SHOTS = [
  { name: "home-devices", label: "Home on laptop, tablet and phone" },
  { name: "laptop-hands", label: "Noot on a laptop" },
  { name: "home-phone", label: "Home on a phone" },
  { name: "learn-phones", label: "Learn and menu on two phones" },
] as const;
type ShotName = (typeof SHOTS)[number]["name"];
const shotIndex = (name: ShotName) => SHOTS.findIndex((shot) => shot.name === name);
const src = (name: string, theme: "dark" | "light") => `${DIR}/${name}-${theme}-4.webp`;

function ThemedImage({ name, alt, sizes, priority, className }: { name: string; alt: string; sizes: string; priority?: boolean; className?: string }) {
  return (
    <>
      {(["dark", "light"] as const).map((theme) => (
        <Image
          key={theme}
          src={src(name, theme)}
          alt={theme === "dark" ? alt : ""}
          aria-hidden={theme === "light" ? true : undefined}
          fill
          sizes={sizes}
          quality={90}
          priority={priority}
          draggable={false}
          className={cn("select-none", className, theme === "dark" ? "hidden dark:block" : "dark:hidden")}
        />
      ))}
    </>
  );
}

/** A clickable product shot: opens the full-size preview. */
function Shot({ name, sizes, contain, focus, className, onOpen, children }: { name: ShotName; sizes: string; contain?: boolean; focus?: string; className?: string; onOpen: (index: number) => void; children?: ReactNode }) {
  const shot = SHOTS[shotIndex(name)];
  return (
    <button
      type="button"
      onClick={() => onOpen(shotIndex(name))}
      aria-label={`Preview: Noot ${shot.label}`}
      className={cn("noot-tile group/tile relative block cursor-zoom-in overflow-hidden rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a8d63a]", className)}
    >
      <ThemedImage
        name={name}
        alt={`Noot ${shot.label}`}
        sizes={sizes}
        className={cn(contain ? "object-contain object-[50%_35%]" : "object-cover", focus, "transition-transform duration-700 ease-out group-hover/tile:scale-[1.03]")}
      />
      <span className="absolute top-3 right-3 grid size-8 place-items-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur transition-opacity group-hover/tile:opacity-100 group-focus-visible/tile:opacity-100" aria-hidden="true">
        <Expand className="size-3.5" />
      </span>
      {children}
    </button>
  );
}

/** Full-screen preview of the shots, with previous / next and keyboard control. */
function Preview({ index, onClose, onMove }: { index: number; onClose: () => void; onMove: (step: number) => void }) {
  const shot = SHOTS[index];
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") onMove(1);
      if (event.key === "ArrowLeft") onMove(-1);
    };
    const overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, onMove]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Noot ${shot.label}`} className="fixed inset-0 z-[200] flex flex-col bg-black/90 backdrop-blur-md" onClick={onClose}>
      <div className="flex items-center justify-between gap-4 px-5 py-4 text-white md:px-8">
        <p className="font-mono text-[11px] tracking-[0.16em] uppercase">
          <span className="text-[#a8d63a]">Noot</span> · {shot.label}
          <span className="ml-3 text-white/50">
            {index + 1} / {SHOTS.length}
          </span>
        </p>
        <button type="button" onClick={onClose} aria-label="Close preview" className="grid size-10 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20">
          <X className="size-5" />
        </button>
      </div>
      <div className="relative min-h-0 flex-1" onClick={(event) => event.stopPropagation()}>
        <ThemedImage key={shot.name} name={shot.name} alt={`Noot ${shot.label}`} sizes="100vw" priority className="object-contain p-2 md:p-6" />
        {(
          [
            [-1, "Previous shot", ArrowLeft, "left-3 md:left-6"],
            [1, "Next shot", ArrowRight, "right-3 md:right-6"],
          ] as const
        ).map(([step, label, Icon, place]) => (
          <button
            key={step}
            type="button"
            onClick={() => onMove(step)}
            aria-label={label}
            className={cn("absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-[#a8d63a] hover:text-[#14230a]", place)}
          >
            <Icon className="size-5" />
          </button>
        ))}
      </div>
      <div className="flex justify-center gap-2 px-4 py-4" onClick={(event) => event.stopPropagation()}>
        {SHOTS.map((item, i) => (
          <button
            key={item.name}
            type="button"
            onClick={() => onMove(i - index)}
            aria-label={`Show ${item.label}`}
            aria-current={i === index}
            className={cn("relative h-12 w-16 overflow-hidden rounded-md ring-2 transition", i === index ? "ring-[#a8d63a]" : "opacity-50 ring-transparent hover:opacity-100")}
          >
            <ThemedImage name={item.name} alt="" sizes="64px" className="object-cover" />
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}

/** Screen 1: the landscape shot is the card, with the brief set into its backdrop. */
function Hero({ onOpen, className }: { onOpen: (index: number) => void; className?: string }) {
  return (
    <div className={cn("noot-hero-card relative overflow-hidden rounded-3xl", className)}>
      <button
        type="button"
        onClick={() => onOpen(0)}
        aria-label="Preview: Noot Home on laptop, tablet and phone"
        className="group/tile noot-hero-media absolute cursor-zoom-in focus-visible:outline-2 focus-visible:outline-[#a8d63a]"
      >
        <ThemedImage name="home-devices" alt="Noot Home on a laptop, tablet and phone" sizes="(min-width: 768px) 70vw, 100vw" priority className="object-contain object-left transition-transform duration-700 ease-out group-hover/tile:scale-[1.02]" />
      </button>

      <div className="noot-hero-copy pointer-events-none relative flex flex-col justify-center">
        <h3 className="text-5xl font-medium tracking-tight text-[var(--hero-fg)] md:text-6xl">
          Noot<span className="text-[#a8d63a]">.</span>
        </h3>
        <p className="font-space mt-4 max-w-sm leading-relaxed text-[var(--hero-muted)]">
          One app for your plans, money, notes and study cards — <span className="text-[var(--hero-fg)]">just say it and Noot sorts it.</span>
        </p>
        <p className="mt-6 font-mono text-[10px] tracking-[0.18em] text-[var(--hero-muted)] uppercase">Built with</p>
        <ul className="mt-2.5 flex max-w-sm flex-wrap gap-1.5">
          {STACK.map((tag) => (
            <li key={tag} className="rounded-md border border-[var(--hero-line)] px-2.5 py-1 font-mono text-[11px] text-[var(--hero-fg)]">
              {tag}
            </li>
          ))}
        </ul>
        <div className="pointer-events-auto mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
          <a
            href={NOOT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex w-fit items-center gap-2 rounded-full bg-[#a8d63a] px-5 py-2.5 text-sm font-semibold text-[#14230a] transition-[filter,transform] hover:brightness-110 active:scale-[0.98]"
          >
            Visit Noot
            <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </a>
          <ExploreLink />
        </div>
      </div>
    </div>
  );
}

/** The highlight's article: the Noot project page. */
function ExploreLink({ className }: { className?: string }) {
  return (
    <Link href={ARTICLE} className={cn("group inline-flex items-center gap-1.5 text-lg font-medium text-[#4d6a0f] transition-colors hover:text-[#14230a] dark:text-[#a8d63a] dark:hover:text-[#d6f28a]", className)}>
      Explore
      <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </Link>
  );
}

/** What "say it" means: one spoken sentence, sorted into the modules it belongs to. */
function VoiceCard() {
  return (
    <div className="noot-card flex h-[46%] flex-none flex-col justify-between gap-3 rounded-2xl p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-9 flex-none place-items-center rounded-full bg-[#a8d63a] text-[#14230a]" aria-hidden="true">
          <Mic className="size-4" />
        </span>
        <p className="text-[clamp(0.85rem,calc(var(--h)*0.022),1.05rem)] leading-snug font-medium">
          &ldquo;Spent 250 on lunch, and remind me to pay rent on Dec 10 at 9 AM.&rdquo;
        </p>
      </div>
      <ul className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
        <li className="rounded-full bg-[#a8d63a] px-2.5 py-1 text-[#14230a]">Finance · ₱250 lunch</li>
        <li className="rounded-full border border-[var(--card-line)] px-2.5 py-1">Plan · Rent, Dec 10, 9:00 AM</li>
      </ul>
    </div>
  );
}

/** Brand card: the Noot cube on its construction grid. */
function LogoCard() {
  return (
    <div className="noot-card relative flex flex-1 items-center justify-center overflow-hidden rounded-2xl">
      <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeOpacity=".14" strokeWidth="1">
          <circle cx="200" cy="130" r="98" />
          <circle cx="200" cy="130" r="62" />
          <circle cx="122" cy="130" r="54" />
          <circle cx="278" cy="130" r="54" />
          <path d="M0 130h400M200 0v260M60 30l280 200M60 230 340 30" />
        </g>
        <svg x="150" y="72" width="100" height="116" viewBox="145 50 965 1120">
          <path fill="#a8d63a" d="M627 50 1110 329v562l-483 279-482-279V329z" />
          <g fill="#14230a">
            <path d="m238 356 390-230 84 52v179l152-89 125 76-362 221-92-54 42-237-232 144z" />
            <path fillRule="evenodd" d="m210 406 163 99q23 14 23 47v376q0 33-23 25l-163-87zm58 140v250l70 42V588zm155 32q0-22 22-34l144 85q21 12 21 43v385q0 43-29 27l-158-92zm58 89v244l70 40V710z" />
            <path d="m656 619 387-222v139l-129 77v337l-106 61V674l-152 83z" />
          </g>
        </svg>
      </svg>
    </div>
  );
}

function Mark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[11px] font-semibold", className)}>
      <svg viewBox="145 50 965 1120" className="size-3.5" aria-hidden="true">
        <path fill="currentColor" d="M627 50 1110 329v562l-483 279-482-279V329z" />
      </svg>
      Noot
    </span>
  );
}

/**
 * Screen 2, a brand board across the full width: a lime statement over a phone shot, one spoken sentence sorted into
 * modules and the logo, a laptop shot, and three one-line cards. Few shots — the text and the lime carry it.
 */
function Bento({ onOpen }: { onOpen: (index: number) => void }) {
  return (
    <div className="noot-bento">
      <div className="noot-col">
        <div
          className="relative flex h-[34%] flex-none flex-col justify-between overflow-hidden rounded-2xl p-6 text-[#14230a]"
          style={{ background: "radial-gradient(120% 120% at 100% 0%, #e4fb9b 0%, #a8d63a 45%, #6f9a1c 100%)" }}
        >
          <span className="noot-caption text-[clamp(1.4rem,calc(var(--h)*0.055),2.4rem)]">
            Say it.
            <br />
            Noot sorts it.
          </span>
          <span className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a href={NOOT_URL} target="_blank" rel="noopener noreferrer" className="group inline-flex w-fit items-center gap-2 rounded-full bg-[#0b0f07] py-1 pr-1 pl-4 text-[11px] font-semibold tracking-wider text-white uppercase">
              Visit Noot
              <span className="grid size-7 place-items-center rounded-full bg-white text-black transition-transform group-hover:translate-x-0.5">
                <ArrowRight className="size-4" />
              </span>
            </a>
            <ExploreLink className="!text-[#14230a] hover:!text-black" />
          </span>
        </div>
        <Shot name="home-phone" sizes="(min-width: 768px) 480px, 60vw" onOpen={onOpen} className="flex-1" />
      </div>

      <div className="noot-block">
        <div className="flex h-[58%] flex-none gap-[var(--gap)]">
          <div className="noot-col">
            <VoiceCard />
            <LogoCard />
          </div>
          <Shot name="laptop-hands" sizes="(min-width: 768px) 640px, 70vw" focus="object-[50%_14%]" onOpen={onOpen} className="noot-col" />
        </div>

        <div className="flex min-h-0 flex-1 gap-[var(--gap)]">
          <Shot name="learn-phones" sizes="(min-width: 768px) 360px, 40vw" contain onOpen={onOpen} className="flex-1 !bg-white dark:!bg-[#0d0d0d]">
            <Mark className="absolute top-4 left-4 text-[var(--card-fg)]" />
            <span className="noot-caption absolute inset-x-3 bottom-4 text-center text-base text-[var(--card-fg)]">Study on any screen</span>
          </Shot>

          <div className="relative flex flex-1 flex-col overflow-hidden rounded-2xl bg-[#eef7d6] p-4 text-[#14230a]">
            <Mark />
            <div className="m-auto text-center">
              <p className="text-[11px] font-medium opacity-60">Spent, last 7 days</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight">₱11,488.12</p>
              <div className="mt-2 flex h-10 items-end justify-center gap-1.5" aria-hidden="true">
                {[40, 65, 30, 85, 55, 100, 45].map((height, index) => (
                  <span key={index} className="w-2.5 rounded-sm" style={{ height: `${height}%`, background: index === 5 ? "#14230a" : "#a8d63a" }} />
                ))}
              </div>
            </div>
            <p className="noot-caption text-center text-base">Track every peso</p>
          </div>

          <div className="relative flex flex-1 flex-col overflow-hidden rounded-2xl p-4 text-[#ecf0e9]" style={{ background: "linear-gradient(160deg, #2a4a1a 0%, #14230a 55%, #070b04 100%)" }}>
            <Mark className="text-[#a8d63a]" />
            <div className="relative m-auto grid size-[clamp(4rem,calc(var(--h)*0.15),6rem)] place-items-center" aria-hidden="true">
              <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#ffffff1f" strokeWidth="3" />
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#a8d63a" strokeWidth="3" strokeLinecap="round" strokeDasharray="58.4 97.4" />
              </svg>
              <span className="text-lg font-semibold">3/5</span>
            </div>
            <p className="noot-caption text-center text-base">Plan your day</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Projects page "Highlights": Noot. On desktop the block pins under the header and scrolling down swipes it to the
 * right — the hero card, then the brand board, each a full screen wide. On phones, and with reduced motion, the hero
 * sits on top and the board scrolls sideways by touch or trackpad. Any shot opens a full-size preview.
 */
export function NootHighlights() {
  const outerRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const [pinned, setPinned] = useState(false);
  const [preview, setPreview] = useState<number | null>(null);

  const open = useCallback((index: number) => setPreview(index), []);
  const close = useCallback(() => setPreview(null), []);
  const move = useCallback((step: number) => setPreview((index) => (index === null ? index : (index + step + SHOTS.length) % SHOTS.length)), []);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px) and (prefers-reduced-motion: no-preference)");
    const update = () => setPinned(desktop.matches);
    update();
    desktop.addEventListener("change", update);
    return () => desktop.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const outer = outerRef.current;
    const sticky = stickyRef.current;
    const view = viewRef.current;
    const track = trackRef.current;
    if (!outer || !sticky || !view || !track) return;
    if (!pinned) {
      outer.style.height = "";
      sticky.style.cssText = "";
      track.style.transform = "";
      return;
    }

    let top = 0;
    let distance = 0;
    let frame = 0;

    const paint = () => {
      frame = 0;
      const start = outer.getBoundingClientRect().top - top;
      const progress = distance > 0 ? Math.min(1, Math.max(0, -start / distance)) : 0;
      track.style.transform = `translate3d(${(-progress * distance).toFixed(1)}px,0,0)`;
      if (barRef.current) barRef.current.style.transform = `scaleX(${progress})`;
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(paint);
    };
    const layout = () => {
      top = document.querySelector("header")?.offsetHeight ?? 80;
      const height = window.innerHeight - top;
      sticky.style.top = `${top}px`;
      sticky.style.height = `${height}px`;
      // Cards take what the label and progress bar leave, up to a comfortable size.
      sticky.style.setProperty("--h", `${Math.round(Math.min(720, Math.max(380, height - 190)))}px`);
      distance = Math.max(0, track.scrollWidth - view.clientWidth);
      outer.style.height = `${height + distance}px`;
      paint();
    };

    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(track);
    observer.observe(view);
    window.addEventListener("resize", layout);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", layout);
      window.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
    };
  }, [pinned]);

  return (
    <section ref={outerRef} aria-labelledby="highlights-title" className="noot-highlights relative border-t border-border/60">
      <div ref={stickyRef} className={cn("flex flex-col", pinned ? "sticky overflow-hidden" : "py-14")}>
        <div className="container-page flex items-end justify-between gap-6 pt-8 pb-6">
          <div>
            <p className="font-mono text-[11px] tracking-[0.18em] text-brand-ink uppercase">Highlights</p>
            <h2 id="highlights-title" className="mt-2 text-3xl font-medium tracking-tight text-foreground md:text-4xl">
              See what I&apos;m building right now.
            </h2>
          </div>
          <p className="hidden items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase md:flex">
            {pinned ? "Scroll to explore · click to preview" : "Swipe to explore · tap to preview"}
            <ArrowRight className="size-3.5 animate-pulse" />
          </p>
        </div>

        {/* Phones: the hero card stacks above the sideways board. */}
        <div className="container-page pb-8 md:hidden">
          <Hero onOpen={open} />
        </div>

        <div ref={viewRef} className={cn("relative min-h-0 flex-1", pinned ? "overflow-hidden" : "overflow-x-auto overscroll-x-contain [scrollbar-width:none]")}>
          <div ref={trackRef} className="noot-track flex h-full w-max items-center will-change-transform">
            <div className="noot-panel hidden md:block">
              <Hero onOpen={open} className="h-full" />
            </div>
            <div className="noot-panel noot-panel-board">
              <Bento onOpen={open} />
            </div>
          </div>
        </div>

        <div className={cn("container-page py-5", !pinned && "hidden")} aria-hidden="true">
          <span className="block h-px w-full overflow-hidden bg-border">
            <span ref={barRef} className="block h-full w-full origin-left scale-x-0 bg-[#a8d63a]" />
          </span>
        </div>
      </div>

      {preview !== null && <Preview index={preview} onClose={close} onMove={move} />}
    </section>
  );
}
