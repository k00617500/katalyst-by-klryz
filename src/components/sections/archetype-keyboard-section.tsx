"use client";

import { useCallback, useState } from "react";
import { MechanicalKeyboard } from "@/components/sections/mechanical-keyboard";
import { ScrambleText } from "@/components/animations/scramble-text";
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

export function ArchetypeKeyboardSection() {
  const [index, setIndex] = useState<number | null>(null);

  const generate = useCallback(() => {
    setIndex((prev) => pickArchetype(prev));
  }, []);

  const archetype = index !== null ? archetypes[index] : null;
  const displayText = archetype
    ? `${archetype.name} — ${archetype.description}`.toLowerCase()
    : DEFAULT_TEXT;

  return (
    <section
      className="archetype-section container-page section-y relative overflow-hidden border-t border-border/60"
    >
      <div className="mx-auto flex max-w-4xl flex-col items-center text-center">
        <h2 className="font-heading text-3xl font-medium tracking-tight md:text-4xl">
          Why &apos;The Katalyst?&apos;
        </h2>

        <div className="archetype-display mt-8">
          <ScrambleText text={displayText} animate={archetype !== null} />
        </div>

        <MechanicalKeyboard onEnter={generate} />
      </div>
    </section>
  );
}
