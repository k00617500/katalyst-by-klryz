import type { ExperienceEntry } from "@/types/experience";

function parse(value: string) {
  if (/^\d{4}$/.test(value)) return { year: Number(value), month: null };
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : { year: date.getFullYear(), month: date.getMonth() };
}

const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"}`;

export function periodLabel(entry: ExperienceEntry) {
  if (entry.dateLabel) return entry.dateLabel;
  if (!entry.startDate) return "";
  const end = entry.current ? "Present" : entry.endDate;
  return end ? `${entry.startDate} — ${end}` : entry.startDate;
}

/** How long a role lasted. Months are only stated when both ends have one; year-only dates give "about N yrs". */
export function tenure(entry: ExperienceEntry, now = new Date()) {
  const [labelStart, labelEnd] = entry.dateLabel?.split(/[–—-]/).map((part) => part.trim()) ?? [];
  const start = parse(entry.startDate ?? labelStart ?? "");
  if (!start) return "";
  const today = { year: now.getFullYear(), month: now.getMonth() };
  const stated = entry.current ? null : parse(entry.endDate ?? labelEnd ?? "");
  // A role that ends in a future year is still running, so count up to today.
  const end = !stated || stated.year > today.year ? today : stated;

  if (start.month === null || end.month === null) {
    const years = end.year - start.year;
    return years > 0 ? `about ${plural(years, "yr")}` : "under 1 yr";
  }
  const months = Math.max(1, (end.year - start.year) * 12 + end.month - start.month);
  const years = Math.floor(months / 12);
  return [years && plural(years, "yr"), months % 12 && plural(months % 12, "mo")].filter(Boolean).join(" and ");
}
