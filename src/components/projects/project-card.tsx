import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Project } from "@/types/project";

const categoryLabels: Record<string, string> = {
  "web-development": "Web Development",
  "mobile-applications": "Mobile Applications",
  "ui-ux-design": "UI/UX Design",
  "startup-entrepreneurship": "Startup & Entrepreneurship",
  "research-innovation": "Research & Innovation",
  "creative-design": "Creative Design",
};

/** `compact` is the small version for "Related Projects": a quiet card with no outline, a short blurb and no tech tags. */
export function ProjectCard({
  project,
  compact = false,
}: {
  project: Project;
  compact?: boolean;
}) {
  return (
    <Link
      href={`/projects/${project.slug}`}
      className={cn(
        "group block overflow-hidden rounded-2xl bg-card transition-colors",
        compact ? "hover:bg-muted" : "border border-border hover:border-brand",
      )}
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
        <h3
          className={cn(
            "font-medium tracking-tight",
            compact ? "text-lg" : "text-xl",
          )}
        >
          {project.title}
        </h3>
        <p
          className={cn(
            "font-space text-sm text-muted-foreground",
            compact && "line-clamp-2",
          )}
        >
          {project.shortDescription}
        </p>
        {!compact && (
          <div className="flex flex-wrap gap-2 pt-1">
            {project.technologies.slice(0, 4).map((tech) => (
              <span
                key={tech}
                className="rounded-md border border-border px-2.5 py-1 font-mono text-[11px] text-muted-foreground"
              >
                {tech}
              </span>
            ))}
          </div>
        )}
        <span className="inline-flex items-center gap-1.5 pt-1 text-sm font-medium text-brand-ink">
          Explore
          <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
        </span>
      </div>
    </Link>
  );
}
