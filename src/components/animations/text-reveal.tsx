"use client";

import { useRef, type ElementType } from "react";
import { gsap, useGSAP, registerGsap } from "@/components/providers/gsap-provider";
import { whenReady } from "./ready";

interface TextRevealProps {
  text: string;
  className?: string;
  as?: ElementType;
  delay?: number;
  scrollTriggered?: boolean;
}

registerGsap();

export function TextReveal({
  text,
  className,
  as: Tag = "span",
  delay = 0,
  scrollTriggered = false,
}: TextRevealProps) {
  const ref = useRef<HTMLElement>(null);
  const words = text.split(" ");

  useGSAP(
    () => {
      if (!ref.current) return;
      const prefersReduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      const targets = ref.current.querySelectorAll<HTMLElement>("[data-word]");
      if (prefersReduced) {
        gsap.set(targets, { opacity: 1, y: 0 });
        return;
      }

      const tween = gsap.fromTo(
        targets,
        { opacity: 0, y: "105%", rotate: 6, filter: "blur(10px)" },
        {
          opacity: 1,
          y: "0%",
          rotate: 0,
          filter: "blur(0px)",
          duration: 1.1,
          delay,
          ease: "power4.out",
          stagger: 0.09,
          scrollTrigger: scrollTriggered
            ? {
                trigger: ref.current,
                start: "top 85%",
                toggleActions: "play none none reverse",
              }
            : undefined,
        },
      );
      if (scrollTriggered) return;
      tween.pause();
      return whenReady(() => tween.play());
    },
    { scope: ref },
  );

  const Element = Tag as ElementType;

  return (
    <Element ref={ref} className={className} aria-label={text}>
      {words.map((word, i) => (
        <span
          key={`${word}-${i}`}
          className="inline-block overflow-hidden align-top pb-[0.08em]"
          aria-hidden="true"
        >
          <span data-word className="inline-block will-change-transform">
            {word}
            {i < words.length - 1 ? " " : ""}
          </span>
        </span>
      ))}
    </Element>
  );
}
