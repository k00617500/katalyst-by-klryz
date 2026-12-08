"use client";

import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { Aperture, Armchair, ArrowUpRight, Award, BookOpen, Brain, Briefcase, Brush, Camera, ChartColumn, ChartPie, ChartSpline, ClipboardCheck, Clock, Code, Coffee, Crop, Database, FileText, Film, FlaskConical, GraduationCap, Handshake, Hash, Headphones, Image as ImageIcon, Kanban, Laptop, Layers, LayoutTemplate, Lightbulb, Link2, Map as MapIcon, MapPin, Megaphone, MessageCircle, Newspaper, Palette, PencilRuler, PenTool, Presentation, Rocket, Search, Share2, SlidersHorizontal, Smartphone, Sprout, Target, ThumbsUp, Tractor, TrendingUp, Trophy, Truck, Type, Users, Warehouse, Wheat, Wifi, type LucideIcon } from "lucide-react";
import { useSound } from "@/components/providers/sound-provider";
import { useDesktop } from "@/components/animations/use-desktop";
import { periodLabel, tenure } from "@/lib/tenure";
import type { ExperienceEntry } from "@/types/experience";

// Twelve icons per box, each set drawn from what the role actually involves.
const boxIcons: Record<string, LucideIcon[]> = {
  // Thesis: research, project management, UI/UX, web, logistic regression.
  "asenxo-thesis": [GraduationCap, FlaskConical, ChartSpline, ClipboardCheck, PenTool, Code, Database, Kanban, Brain, FileText, Users, Target],
  // Creative direction at a study hub.
  "cramgrounds-study-hub": [BookOpen, Coffee, Palette, Lightbulb, PencilRuler, Armchair, Wifi, Clock, ImageIcon, Brush, Megaphone, Users],
  // Founder and CEO of a technology startup.
  "foreal-solutions": [Rocket, Lightbulb, Briefcase, TrendingUp, Trophy, Handshake, Presentation, Target, Code, Smartphone, Award, Users],
  // AgriChain: agriculture, supply chain, GIS, mentors and investors.
  "wvsu-binhi-tbi": [Sprout, Wheat, Tractor, Truck, MapIcon, MapPin, Warehouse, Link2, Handshake, Presentation, Megaphone, ChartColumn],
  // Social media, infographics and tech reviews.
  techyger: [Smartphone, Share2, Megaphone, ChartPie, ImageIcon, ThumbsUp, MessageCircle, Laptop, Headphones, Search, Palette, Hash],
  // Publication: photojournalism, art direction, layout.
  "icon-publication": [Camera, Newspaper, PenTool, LayoutTemplate, Palette, Aperture, ImageIcon, Type, Clock, PencilRuler, BookOpen, Crop],
  // Layout and photography for LINK.exe.
  "link-exe": [LayoutTemplate, Camera, Crop, Type, ImageIcon, Newspaper, SlidersHorizontal, Aperture, Layers, Brush, Film, PenTool],
};

// Short names so each box can be read from the strip that shows past its neighbour.
const shortNames: Record<string, string> = {
  "asenxo-thesis": "ASENXO",
  "cramgrounds-study-hub": "Cramgrounds",
  "foreal-solutions": "Foreal",
  "wvsu-binhi-tbi": "BINHI TBI",
  techyger: "TechyGer",
  "icon-publication": "ICON",
  "link-exe": "LINK.exe",
};
const shortName = (entry: ExperienceEntry) => shortNames[entry.id] ?? entry.organization;

function CardContent({ entry }: { entry: ExperienceEntry }) {
  const points = [entry.description, ...(entry.responsibilities ?? [])].filter(Boolean);
  return (
    <>
      <p className="xbox-org">{entry.organization}{entry.location ? ` · ${entry.location}` : ""}</p>
      <h3>{entry.position}</h3>
      <p className="xbox-time"><b>{tenure(entry)}</b> {periodLabel(entry)}</p>
      {points.length > 0 && <ul>{points.map((point) => <li key={point}>{point}</li>)}</ul>}
      {entry.skills && <p className="xbox-tags">{entry.skills.join(" · ")}</p>}
    </>
  );
}

/**
 * Each role is a boxed product on a studio shelf. Clicking a box opens its lid and a card with the position,
 * time spent and description comes out. Wide screens stand every box in one row, the card beside it; phones
 * stack shelves of two, so the boxes and their icons stay large, with the card under the opened box's shelf.
 */
export function ExperienceBoxes({ entries, heading, footer }: {
  entries: ExperienceEntry[];
  heading: ReactNode;
  footer?: ReactNode;
}) {
  const desktop = useDesktop();
  const [active, setActive] = useState<number | null>(null);
  const { playKey } = useSound();
  // While a box is open, a click anywhere outside its card closes it, the blurred boxes included.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target as Element).closest(".xbox-card, .xbox-hit, .xbox-bar a")) setActive(null);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setActive(null); };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("click", onClick); document.removeEventListener("keydown", onKeyDown); };
  }, []);
  // Hovering only ticks; a click opens a box, and the next click on any box closes it.
  const toggle = (i: number) => {
    playKey(i * 3, 1);
    setActive(active === null ? i : null);
  };
  const current = active === null ? null : entries[active];
  const perRow = desktop ? entries.length : 2;
  const rows = Array.from({ length: Math.ceil(entries.length / perRow) }, (_, r) => entries.slice(r * perRow, (r + 1) * perRow));

  return (
    <section className="container-page section-y border-t border-border/60">
      <div className="xbox-heading mb-6">{heading}</div>
      <div className="xbox-stage" data-no-fade data-phone={!desktop || undefined} style={{ "--count": perRow } as CSSProperties}>
        <div className="xbox-bar">
          <span aria-live="polite">
            <strong>{current ? current.organization : "Experience"}</strong>
            {current ? ` · ${periodLabel(current)}` : ` · ${desktop ? "click" : "tap"} any box to unbox it`}
          </span>
          {current?.website
            ? <a className="xbox-pill" href={current.website} target="_blank" rel="noopener noreferrer">Visit site <ArrowUpRight className="size-4" /></a>
            : null}
        </div>

        {rows.map((row, r) => (
          <Fragment key={row[0].id}>
            <div className="xbox-row" data-single={(!desktop && row.length === 1) || undefined}>
              {row.map((entry, column) => {
                const i = r * perRow + column;
                const opened = active === i;
                const spot = entries.length > 1 ? i / (entries.length - 1) : 0;
                return (
                  <div key={entry.id} className="xbox" data-open={opened || undefined} data-flip={spot > 0.5 || undefined}
                    style={{ "--i": column, "--spot": spot, zIndex: opened ? 50 : column + 1 } as CSSProperties} data-latest={i === 0 || undefined}>
                    <button type="button" className="xbox-hit" aria-expanded={opened}
                      aria-label={`${entry.organization}: ${entry.position}`} aria-describedby={`xbox-card-${entry.id}`}
                      data-key-sound onPointerEnter={() => { if (!opened) playKey(i * 3, 0.35); }} onClick={() => toggle(i)}>
                      <span className="xbox-body" aria-hidden>
                        <span className="xbox-face xbox-inside" />
                        <span className="xbox-face xbox-slip" />
                        <span className="xbox-face xbox-side"><span>{entry.organization}</span></span>
                        <span className="xbox-face xbox-front">
                          <span className="xbox-brand"><Image src="/images/katalyst-logo.png" alt="" width={20} height={20} />the katalyst.</span>
                          <span className="xbox-icons">{boxIcons[entry.id]?.map((Icon, n) => <Icon key={n} />)}</span>
                          <span className="xbox-name">{shortName(entry)}<small>{periodLabel(entry)}</small></span>
                        </span>
                        <span className="xbox-face xbox-lid" />
                      </span>
                    </button>
                    <div id={`xbox-card-${entry.id}`} role="tooltip" className="xbox-card">
                      <CardContent entry={entry} />
                    </div>
                  </div>
                );
              })}
            </div>
            {!desktop && current && row.includes(current) && (
              <div className="xbox-card xbox-card-below" ref={(node) => node?.scrollIntoView({ block: "nearest", behavior: "smooth" })}>
                <CardContent entry={current} />
              </div>
            )}
          </Fragment>
        ))}

        {footer}
      </div>
    </section>
  );
}
