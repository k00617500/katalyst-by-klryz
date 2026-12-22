"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const STACK = ["TypeScript", "Next.js", "React", "Tailwind CSS", "Supabase", "PostgreSQL", "Capacitor"];
// One screenshot serves both themes: the landing page is light in light and dark mode.
const LANDING = "/images/projects/noot/highlights/landing.webp";
const ALT = "Noot's landing page: Your day, narrated by Noot!";

/** Full-screen view of the landing page. Escape, the cross or a click outside closes it. */
function Preview({ onClose }: { onClose: () => void }) {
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
    <div role="dialog" aria-modal="true" aria-label="Noot landing page" className="fixed inset-0 z-[200] flex flex-col bg-black/90 backdrop-blur-md" onClick={onClose}>
      <div className="flex items-center justify-between gap-4 px-5 py-4 text-white md:px-8">
        <p className="font-mono text-[11px] tracking-[0.16em] uppercase">
          <span className="text-[#a8d63a]">Noot</span> · Landing page
        </p>
        <button type="button" onClick={onClose} aria-label="Close preview" className="grid size-10 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20">
          <X className="size-5" />
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        <Image src={LANDING} alt={ALT} fill sizes="100vw" quality={90} priority draggable={false} className="object-contain p-2 select-none md:p-6" />
      </div>
    </div>,
    document.body,
  );
}

/** The Noot card: a screenshot of its landing page, with what it is built with. */
function Hero({ onOpen, className }: { onOpen: () => void; className?: string }) {
  return (
    <div className={cn("noot-hero-card relative overflow-hidden rounded-3xl", className)}>
      <h3 className="sr-only">Noot</h3>
      <button
        type="button"
        onClick={onOpen}
        aria-label="Preview: Noot landing page"
        className="group/tile noot-hero-media cursor-zoom-in overflow-hidden rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a8d63a]"
      >
        <Image src={LANDING} alt={ALT} fill sizes="(min-width: 1024px) 70vw, 100vw" quality={90} priority draggable={false} className="object-cover select-none transition-transform duration-700 ease-out group-hover/tile:scale-[1.02]" />
      </button>

      <div className="noot-hero-copy">
        <p className="font-mono text-[10px] tracking-[0.18em] text-[var(--hero-muted)] uppercase">Built with</p>
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {STACK.map((tag) => (
            <li key={tag} className="rounded-md bg-[var(--hero-line)] px-2.5 py-1 font-mono text-[11px] text-[var(--hero-fg)]">
              {tag}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Projects page "Highlights": the Noot card. Clicking the screenshot opens it full size. */
export function NootHighlights() {
  const [preview, setPreview] = useState(false);

  return (
    <section aria-labelledby="highlights-title" className="noot-highlights border-t border-border/60 py-14">
      <div className="container-page">
        <p className="font-mono text-[11px] tracking-[0.18em] text-brand-ink uppercase">Highlights</p>
        <h2 id="highlights-title" className="mt-2 text-3xl font-medium tracking-tight text-foreground md:text-4xl">
          See what I&apos;m building right now.
        </h2>
        <Hero onOpen={() => setPreview(true)} className="mt-8" />
      </div>

      {preview && <Preview onClose={() => setPreview(false)} />}
    </section>
  );
}
