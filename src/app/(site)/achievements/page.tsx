import type { Metadata } from "next";
import { TextReveal } from "@/components/animations/text-reveal";
import { AchievementCard, categoryLabels } from "@/components/achievements/achievement-card";
import { AchievementRail } from "@/components/achievements/achievement-rail";
import { achievements } from "@/data/achievements";

export const metadata: Metadata = {
  title: "Achievements",
  description: "Academic, startup, and competition recognition.",
};

// Same category order as the labels: Academic first, Competitions after.
const order = Object.keys(categoryLabels);
const sorted = [...achievements].sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));

export default function AchievementsPage() {
  return (
    <>
      <section className="container-page section-y">
        <span className="font-mono text-xs tracking-[0.2em] text-brand-ink uppercase">
          Achievements
        </span>
        <TextReveal
          text="Recognition across academics and innovation."
          as="h1"
          className="mt-4 max-w-3xl text-balance text-4xl font-medium tracking-tight md:text-6xl"
        />
      </section>

      <AchievementRail>
        {sorted.map((item) => <AchievementCard key={item.id} item={item} />)}
      </AchievementRail>
    </>
  );
}
