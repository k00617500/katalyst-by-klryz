import type { Metadata } from "next";
import Link from "next/link";
import { TextReveal } from "@/components/animations/text-reveal";
import { ScrollReveal } from "@/components/animations/scroll-reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { Button } from "@/components/ui/button";
import { ExperienceBoxes } from "@/components/experience/experience-boxes";
import { experienceEntries } from "@/data/experience";
import { profile } from "@/data/profile";
import { SessionList } from "@/components/experience/session-list";
import { tourDates } from "@/data/educational-tour";
import { TourList } from "@/components/experience/tour-list";

export const metadata: Metadata = {
  title: "Experience",
  description:
    "Professional experience, startup work, and organizational leadership.",
};

export default function ExperiencePage() {
  return (
    <>
      <section className="container-page section-y">
        <span className="font-mono text-xs tracking-[0.2em] text-brand-ink uppercase">
          Experience
        </span>
        <TextReveal
          text="Professional work, startups, and leadership."
          as="h1"
          className="mt-4 max-w-3xl text-balance text-4xl font-medium tracking-tight md:text-6xl"
        />
      </section>

      <ExperienceBoxes
        entries={experienceEntries}
        heading={<SectionHeading eyebrow="Overview" title="A record of where I've contributed" description="From founding a startup to leading creative and media teams, here's where I've put in the work." />}
      />

      <SessionList />
      <section className="container-page section-y border-t border-border/60">
        <SectionHeading eyebrow="Educational tour" title="Companies visited" description={`Learning journal · ${tourDates}`} className="mb-10" />
        <TourList />
      </section>

      <section className="container-page section-y border-t border-border/60">
        <ScrollReveal className="flex flex-wrap items-center gap-6">
          <Button asChild size="lg" className="rounded-full px-8">
            <Link href={profile.resumeUrl} target="_blank">
              Download Résumé
            </Link>
          </Button>
        </ScrollReveal>
      </section>
    </>
  );
}
