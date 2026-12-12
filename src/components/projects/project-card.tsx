import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import type { Project } from "@/types/project";

const categoryLabels: Record<string, string> = {
  "web-development": "Web Development",
  "mobile-applications": "Mobile Applications",
  "ui-ux-design": "UI/UX Design",
  "startup-entrepreneurship": "Startup & Entrepreneurship",
  "research-innovation": "Research & Innovation",
  "creative-design": "Creative Design",
};

/** `compact` is the smaller card used for a row of related projects. */
export function ProjectCard({ project, compact = false }: { project: Project; compact?: boolean }) {
  return (
    <Link
      href={`/projects/${project.slug}`}
      className="group block overflow-hidden rounded-2xl border border-border bg-card transition-colors hover:border-brand"
    >
      <div className="relative aspect-video overflow-hidden bg-muted">
        <Image
          src={project.thumbnail}
          alt={project.title}
          fill
          sizes="(min-width: 1024px) 33vw, 100vw"
          className="object-contain grayscale transition-[filter,transform] duration-500 ease-out group-hover:scale-[1.02] group-hover:grayscale-0 group-focus-visible:grayscale-0 motion-reduce:transition-none"
        />
      </div>
      <div className={compact ? "space-y-2 p-4" : "space-y-3 p-6"}>
        <div className="flex items-center justify-between gap-2 font-mono text-xs text-muted-foreground uppercase">
          <span>{categoryLabels[project.categories[0]]}</span>
          <span>{project.year}</span>
        </div>
        <h3 className={compact ? "text-base font-medium tracking-tight" : "text-xl font-medium tracking-tight"}>{project.title}</h3>
        <p className={compact ? "line-clamp-2 font-space text-xs text-muted-foreground" : "font-space text-sm text-muted-foreground"}>{project.shortDescription}</p>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {project.technologies.slice(0, compact ? 3 : 4).map((tech) => (
            <span
              key={tech}
              className="rounded-md border border-border px-2.5 py-1 font-mono text-[11px] text-muted-foreground"
            >
              {tech}
            </span>
          ))}
        </div>
        <span className={compact ? "inline-flex items-center gap-1.5 pt-1 text-xs font-medium text-brand-ink" : "inline-flex items-center gap-1.5 pt-2 text-sm font-medium text-brand-ink"}>
          Explore
          <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
        </span>
      </div>
    </Link>
  );
}
