import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SectionHeading } from "@/components/ui/section-heading";
import { ExperienceBoxes } from "@/components/experience/experience-boxes";
import { experienceEntries } from "@/data/experience";

export function ExperienceHighlightsSection() {
  return <ExperienceBoxes
    entries={experienceEntries.slice(0, 5)}
    heading={<SectionHeading eyebrow="Experience" title="Where I've put in the work" description="Building products, shaping brands, and leading creative work." />}
    footer={<div className="xbox-more"><p>Want to see more of my experiences?</p><Link href="/experience">Click here to see them all <ArrowRight className="size-4" /></Link></div>}
  />;
}
