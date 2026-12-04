import type { Metadata } from "next";
import { connection } from "next/server";
import { ArrowDown } from "lucide-react";
import { PlaygroundStack } from "@/components/playground/playground-stack";
import { getPlaygroundItems } from "@/lib/playground";
import { TextReveal } from "@/components/animations/text-reveal";
import { VibeCheck } from "@/components/playground/vibe-check";
import { ScrollDown } from "@/components/playground/scroll-down";
import { ChristmasTree } from "@/components/playground/christmas-tree";
import { HorizontalScroll } from "@/components/animations/horizontal-scroll";
import { PinballExperience } from "@/components/pinball/pinball-experience-loader";

export const metadata: Metadata = {
  title: "Playground",
  description: "Creative experiments — photography, graphic design, and interactive prototypes.",
};

export default async function PlaygroundPage() {
  await connection();
  const playgroundItems = await getPlaygroundItems();
  return (
    <>
      <section className="container-page section-y">
        <span className="font-mono text-xs tracking-[0.2em] text-brand-ink uppercase">Playground</span>
        <TextReveal text="A space for things I make for fun." as="h1"
          className="mt-4 max-w-3xl text-balance text-4xl font-medium tracking-tight md:text-6xl" />
        <p className="mt-6 max-w-xl font-space text-balance text-base leading-relaxed text-muted-foreground md:text-lg">
          Photography, graphic design, technical experiments, and UI/UX explorations, all made for the joy of making.
        </p>
        <a href="#pinball" className="group mt-10 inline-flex items-center gap-3 font-mono text-xs tracking-[0.18em] text-muted-foreground uppercase transition-colors hover:text-foreground">
          Scroll down for more giggles &amp; wiggles
          <ArrowDown className="size-4 motion-safe:animate-bounce" aria-hidden="true" />
        </a>
      </section>
      <HorizontalScroll label="Playground">
      <div>
      <section id="pinball" className="container-page scroll-mt-24 pt-10 pb-16">
        <PinballExperience />
      </section>
      <div className="hs-hide"><ScrollDown target="playground-gallery" label="Scroll down to the photo gallery" /></div>
      </div>
      <PlaygroundStack items={playgroundItems} />
      <ChristmasTree />
      </HorizontalScroll>
      <ScrollDown target="vibe-check" label="Scroll down to the vibe check" />
      <VibeCheck />
    </>
  );
}
