"use client";

import { useCallback, useRef, useState } from "react";
import { MechanicalKeyboard } from "@/components/sections/mechanical-keyboard";
import { WpmChallenge } from "@/components/sections/wpm-challenge";
import { REVEAL_SPAN, START_DELAY, ScrambleText } from "@/components/animations/scramble-text";
import { useSound } from "@/components/providers/sound-provider";
import { archetypes } from "@/data/archetypes";

const DEFAULT_TEXT = "press return to know why i'm the katalyst";

function pickArchetype(excludeIndex: number | null) {
  if (archetypes.length <= 1) return 0;
  let next = excludeIndex;
  while (next === excludeIndex) {
    next = Math.floor(Math.random() * archetypes.length);
  }
  return next!;
}

const displayFor = (index: number) => `${archetypes[index].name} — ${archetypes[index].description}`.toLowerCase();

export function ArchetypeKeyboardSection() {
  const [index, setIndex] = useState<number | null>(null);
  const current = useRef<number | null>(null);
  const { playShuffle } = useSound();

  const generate = useCallback(() => {
    const next = pickArchetype(current.current);
    current.current = next;
    setIndex(next);
    // The scramble reveals one word at a time; the shuffle sound follows the same timing.
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    playShuffle(reduced ? 1 : displayFor(next).split(" ").length, reduced ? 0 : START_DELAY, reduced ? 0 : REVEAL_SPAN);
  }, [playShuffle]);

  const displayText = index !== null ? displayFor(index) : DEFAULT_TEXT;

  return (
    <section
      className="archetype-section container-page section-y relative overflow-hidden border-t border-border/60"
    >
      <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <h2 className="font-heading text-3xl font-medium tracking-tight md:text-4xl">
          Why &apos;The Katalyst?&apos;
        </h2>

        <div className="archetype-display mt-8">
          <ScrambleText text={displayText} animate={index !== null} />
        </div>

        <WpmChallenge />

        <MechanicalKeyboard onEnter={generate} />
      </div>
    </section>
  );
}
