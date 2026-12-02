"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { attendedSessions } from "@/data/participation";

const PAGE_SIZE = 5;
const sessions = [...attendedSessions].sort((a, b) => b.date.localeCompare(a.date));
const pageCount = Math.ceil(sessions.length / PAGE_SIZE);

function formatDate(date: string, month: "long" | "short") {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { month, day: "numeric", year: "numeric" });
}

export function SessionList() {
  const [page, setPage] = useState(1);
  const visible = sessions.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <>
      <div className="divide-y divide-border border-t border-border">
        {visible.map((session) => (
          <article key={session.title} className="grid gap-3 py-6 md:grid-cols-[160px_1fr] md:gap-8">
            <time dateTime={session.date} className="font-mono text-xs text-muted-foreground">
              {session.dateLabel ?? formatDate(session.date, "long")}
            </time>
            <div>
              <h3 className="text-lg font-medium">{session.title}</h3>
              {session.speaker && <p className="mt-1 text-sm">Speaker: {session.speaker}</p>}
              {session.location && <p className="mt-1 font-mono text-xs text-muted-foreground">{session.location}</p>}
              {session.summary && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">{session.summary}</p>}
              {session.issued && <p className="mt-2 font-mono text-xs text-muted-foreground">Certificate issued {formatDate(session.issued, "short")}</p>}
            </div>
          </article>
        ))}
      </div>

      <nav aria-label="Attended sessions pages" className="flex items-center justify-center gap-2 border-t border-border pt-6">
        <Button variant="outline" size="icon" className="size-11 rounded-full" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}>
          <ArrowLeft className="size-4" />
        </Button>
        {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
          <Button key={n} variant={n === page ? "default" : "outline"} size="icon" className={`size-11 rounded-full font-mono ${n === page ? "bg-brand text-black" : ""}`} aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} onClick={() => setPage(n)}>
            {n}
          </Button>
        ))}
        <Button variant="outline" size="icon" className="size-11 rounded-full" aria-label="Next page" disabled={page === pageCount} onClick={() => setPage(page + 1)}>
          <ArrowRight className="size-4" />
        </Button>
      </nav>
    </>
  );
}
