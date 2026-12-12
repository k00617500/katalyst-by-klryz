"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowUpRight, ArrowDown } from "lucide-react";
import { gsap, useGSAP, registerGsap } from "@/components/providers/gsap-provider";
import { Button } from "@/components/ui/button";
import { MagneticButton } from "@/components/animations/magnetic-button";
import { profile } from "@/data/profile";
import { HeroKeys } from "@/components/sections/hero-keys";
import { track } from "@/lib/analytics/track";

registerGsap();

const marqueeItems = [
  ...profile.roles,
  "Available for work",
  ...profile.roles,
  "Available for work",
];

export function HeroSection() {
  const ref = useRef<HTMLDivElement>(null);
  const blobRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const prefersReduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      if (prefersReduced) {
        gsap.set("[data-hero-animate]", { opacity: 1, y: 0 });
        return;
      }

      const tl = gsap.timeline({
        defaults: { ease: "power3.out" },
      });

      tl.fromTo(
        "[data-hero-line]",
        { opacity: 0, y: "110%" },
        { opacity: 1, y: "0%", duration: 0.9, stagger: 0.1 },
      )
        .fromTo(
          "[data-hero-sub]",
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.7 },
          "-=0.4",
        )
        .fromTo(
          "[data-hero-cta]",
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.6, stagger: 0.08 },
          "-=0.4",
        );

      if (blobRef.current) {
        gsap.to(blobRef.current, {
          x: 60,
          y: -40,
          duration: 10,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
        });
      }

      gsap.to("[data-marquee-track]", {
        xPercent: -50,
        duration: 44,
        ease: "none",
        repeat: -1,
      });
    },
    { scope: ref },
  );

  return (
    <section
      ref={ref}
      className="noise-overlay relative flex min-h-[calc(100svh-4rem)] flex-col overflow-hidden md:min-h-[calc(100svh-5rem)]"
    >
      <div
        ref={blobRef}
        aria-hidden="true"
        className="glow-blob pointer-events-none absolute top-1/4 right-[-10%] size-[60vw] max-w-[700px] rounded-full bg-accent-purple/20 blur-[130px] md:size-[40vw]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-[-10%] size-[50vw] max-w-[600px] rounded-full bg-accent-cyan/10 blur-[150px]"
      />

      <div className="container-page relative flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center md:gap-3 md:py-4">
        <h1 aria-label={profile.heroHeadline} className="font-hero max-w-6xl text-[clamp(1.7rem,min(9.4vw,11.5svh),6.75rem)] leading-[1.06] font-semibold tracking-tight">
          <span className="block overflow-hidden pb-1">
            <span data-hero-line className="block">
              Building ideas into
            </span>
          </span>
          <span className="block overflow-hidden pb-1">
            <span data-hero-line className="block">
              digital <span className="brand-gradient-text">experiences.</span>
            </span>
          </span>
        </h1>

        <p
          data-hero-sub
          className="max-w-2xl font-space text-balance text-base leading-relaxed text-muted-foreground md:text-lg"
        >
          {profile.name} — {profile.roles[0]}, {profile.roles[1]}, {profile.roles[2]}.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <div data-hero-cta>
            <MagneticButton>
              <Button asChild size="lg" className="rounded-full px-7">
                <Link href="/projects">
                  View Projects
                  <ArrowUpRight className="size-4" />
                </Link>
              </Button>
            </MagneticButton>
          </div>
          <div data-hero-cta>
            <Button asChild size="lg" variant="outline" className="rounded-full px-7">
              <Link href={profile.resumeUrl} target="_blank" onClick={() => track("resume_download")}>
                Download Résumé
              </Link>
            </Button>
          </div>
        </div>

        <HeroKeys />
      </div>

      {/* The bottom strip is frosted glass: translucent and blurred, so the hero's glow shows softly through, in light and dark. */}
      <div className="relative z-10 border-t border-border/60 bg-foreground/[0.045] backdrop-blur-xl backdrop-saturate-150">
      <div
        data-hero-cta
        className="flex items-center gap-2 py-3 pl-6 font-mono text-xs text-muted-foreground md:pl-10 lg:pl-16"
      >
        <ArrowDown className="size-3.5 animate-bounce" />
        Scroll to explore
      </div>

      <div
        aria-hidden="true"
        className="overflow-hidden border-t border-border/60 py-3"
      >
        <div
          data-marquee-track
          className="flex w-max items-center gap-10 whitespace-nowrap will-change-transform"
        >
          {[...marqueeItems, ...marqueeItems].map((item, i) => (
            <span
              key={`${item}-${i}`}
              className="flex items-center gap-10 font-mono text-sm tracking-wide text-muted-foreground uppercase"
            >
              {item}
              <span className="text-brand-ink">&bull;</span>
            </span>
          ))}
        </div>
      </div>
      </div>
    </section>
  );
}
