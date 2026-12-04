import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ScrollReveal } from "@/components/animations/scroll-reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { Button } from "@/components/ui/button";
import { AchievementCard } from "@/components/achievements/achievement-card";
import { achievements } from "@/data/achievements";

const highlightIds = ["nextgenph-2025", "aideas-2025", "silver-medal-academic-award"];

export function AchievementsHighlightsSection() {
  const highlights = achievements.filter((a) => highlightIds.includes(a.id));

  return (
    <section className="container-page section-y border-t border-border/60">
      <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
        <ScrollReveal>
          <SectionHeading eyebrow="Recognition" title="Selected achievements" />
        </ScrollReveal>
        <Button asChild variant="outline" className="rounded-full">
          <Link href="/achievements">
            All achievements
            <ArrowUpRight className="size-4" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {highlights.map((item) => <AchievementCard key={item.id} item={item} />)}
      </div>
    </section>
  );
}
