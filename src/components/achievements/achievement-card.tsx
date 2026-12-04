import { AchievementVisual } from "@/components/achievements/achievement-visual";
import type { Achievement, AchievementCategory } from "@/types/achievement";

export const categoryLabels: Record<AchievementCategory, string> = {
  academic: "Academic",
  "startup-innovation": "Startup & Innovation",
  competition: "Competitions",
  certification: "Certifications",
};

/** Illustration on top, then category, title, who gave it, when, and a short note. */
export function AchievementCard({ item }: { item: Achievement }) {
  const date = item.dateLabel ?? item.year;
  return (
    <article className="ac-card" data-no-fade>
      <AchievementVisual id={item.id} />
      <p className="ac-category">{categoryLabels[item.category]}</p>
      <h3 className="ac-title">{item.title}</h3>
      {item.organization && <p className="ac-org">{item.organization}</p>}
      {/* Skip a date the organization line already states. */}
      {date && !item.organization?.includes(String(date)) && date !== item.organization && <p className="ac-date">{date}</p>}
      {item.description && <p className="ac-note">{item.description}</p>}
    </article>
  );
}
