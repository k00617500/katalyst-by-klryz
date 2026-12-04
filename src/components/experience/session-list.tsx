"use client";

import { CardCarousel } from "@/components/experience/card-carousel";
import { SectionHeading } from "@/components/ui/section-heading";
import { attendedSessions } from "@/data/participation";

const sessions = [...attendedSessions].sort((a, b) => b.date.localeCompare(a.date));

function formatDate(date: string, month: "long" | "short") {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { month, day: "numeric", year: "numeric" });
}

export function SessionList() {
  return (
    <section className="container-page section-y border-t border-border/60">
      <SectionHeading eyebrow="Participation" title="Attended sessions" description="Conferences, roadshows, and webinars — Certificates of Participation" />
      <CardCarousel label="Attended sessions" items={sessions.map((session) => ({
        title: session.title,
        date: session.dateLabel ?? formatDate(session.date, "long"),
        place: session.location,
        details: session.speaker || session.summary || session.issued ? (
          <>
            {session.speaker && <p>Speaker: {session.speaker}</p>}
            {session.summary && <p className="text-muted-foreground">{session.summary}</p>}
            {session.issued && <p className="text-xs text-muted-foreground">Certificate issued {formatDate(session.issued, "short")}</p>}
          </>
        ) : undefined,
      }))} />
    </section>
  );
}
