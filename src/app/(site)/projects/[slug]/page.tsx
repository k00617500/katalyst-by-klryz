import { stat } from "node:fs/promises";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Download, FileText } from "lucide-react";
import { FaGithub } from "react-icons/fa6";
import { ScrollReveal } from "@/components/animations/scroll-reveal";
import { Button } from "@/components/ui/button";
import { MockupCarousel } from "@/components/projects/mockup-carousel";
import { ProjectCard } from "@/components/projects/project-card";
import { getProjectBySlug, projects } from "@/data/projects";
import { getProjectMockups } from "@/lib/project-mockups";

// Beta/open-source projects that spectators can try live via a QR code, and the beta-tester call-out that goes with it.
const betaProjects = new Set(["merkaventures", "dwellr"]);

// Every project with a live link shows a QR code. Projects that aren't open for beta testing say who they are for instead.
const liveAccessCopy: Record<string, { eyebrow: string; body: string }> = {
  asenxo: {
    eyebrow: "DOST SETUP 4.0 · WVSU CICT · Live",
    body: "Scan the QR code or use the link to open the running system. ASENXO is built for the DOST SETUP 4.0 iFund Program and the WVSU College of Information and Communications Technology, so it isn\u2019t open for beta testing.",
  },
};

async function getManualUrl(slug: string) {
  const filename = `${slug}-user-manual.pdf`;
  try {
    const file = await stat(join(process.cwd(), "public", "docs", filename));
    return file.isFile() && file.size > 0 ? `/docs/${filename}` : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export function generateStaticParams() {
  return projects.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const project = getProjectBySlug(slug);
  if (!project) return {};
  return {
    title: project.title,
    description: project.shortDescription,
  };
}

function InfoSection({
  title,
  wide = false,
  children,
}: {
  title: string;
  /** Spans both columns instead of sitting inside one. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    // break-inside-avoid keeps each section whole inside the two-column flow.
    <section className={`mb-9 break-inside-avoid ${wide ? "md:pt-12 md:[column-span:all]" : ""}`}>
      <h2 className="text-xl font-medium tracking-tight">{title}</h2>
      <div className="mt-3 text-[15px] leading-[1.75] text-muted-foreground md:text-base">
        {children}
      </div>
    </section>
  );
}

/** One of the two equal cards at the foot of a project page: a square tile on one side, the words and actions on the other. */
function AccessCard({
  id,
  titleId,
  media,
  eyebrow,
  title,
  body,
  children,
}: {
  id: string;
  titleId: string;
  media: React.ReactNode;
  eyebrow: string;
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <div id={id} className="@container scroll-mt-28">
      <section
        aria-labelledby={titleId}
        className="flex h-full flex-col items-center gap-5 rounded-lg bg-card p-5 text-center text-card-foreground @md:flex-row @md:items-stretch @md:text-left md:p-6"
      >
        <div className="shrink-0 @md:self-center">{media}</div>
        <div className="flex min-w-0 flex-1 flex-col items-center @md:items-start">
          <p className="font-mono text-[11px] tracking-wide text-muted-foreground uppercase">{eyebrow}</p>
          <h2 id={titleId} className="mt-2 text-xl font-medium tracking-tight">
            {title}
          </h2>
          <p className="mt-2 font-space text-sm leading-relaxed text-muted-foreground">{body}</p>
          {children}
        </div>
      </section>
    </div>
  );
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = getProjectBySlug(slug);
  if (!project) notFound();

  const manualUrl = await getManualUrl(project.slug);
  const mockups = await getProjectMockups(project.slug);
  const showLiveAccess = !!project.liveUrl;
  const isBeta = betaProjects.has(project.slug);
  const customCopy = liveAccessCopy[project.slug];
  const cs = project.caseStudy;
  const related = projects.filter((p) => p.slug !== project.slug).slice(0, 3);

  return (
    <>
      <section className="container-page py-12 md:py-16">
        <Button asChild variant="ghost" size="sm" className="mb-8 -ml-3">
          <Link href="/projects">
            <ArrowLeft className="size-4" />
            All Projects
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs tracking-wide text-muted-foreground uppercase">
          <span>{project.year}</span>
          <span>&middot;</span>
          {project.categories.map((c) => (
            <span key={c}>{c.replace(/-/g, " ")}</span>
          ))}
        </div>

        <h1 className="mt-4 max-w-4xl text-balance text-4xl font-medium tracking-tight md:text-6xl">
          {project.title}
        </h1>
        <p className="mt-6 max-w-2xl font-space text-balance text-base leading-relaxed text-muted-foreground md:text-lg">
          {project.shortDescription}
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          {project.liveUrl && (
            <Button asChild className="rounded-full">
              <Link href={project.liveUrl} target="_blank">
                Visit Live Project
                <ArrowUpRight className="size-4" />
              </Link>
            </Button>
          )}
          {project.githubUrl && (
            <Button asChild variant="outline" className="rounded-full">
              <Link href={project.githubUrl} target="_blank">
                <FaGithub className="size-4" />
                View on GitHub
              </Link>
            </Button>
          )}
        </div>
      </section>

      {mockups ? (
        <MockupCarousel title={project.title} mockups={mockups} />
      ) : (
        <section className="px-6 md:px-10">
          <ScrollReveal className="relative mx-auto aspect-video w-full max-w-[760px] overflow-hidden rounded-lg border border-border bg-muted">
            <Image
              src={project.thumbnail}
              alt={project.title}
              fill
              sizes="(min-width: 820px) 760px, 90vw"
              className="object-contain"
              priority
            />
          </ScrollReveal>
        </section>
      )}

      <article className="mx-auto w-full max-w-[1100px] px-6 pt-12 pb-4 md:columns-2 md:gap-x-14 md:px-10 md:pt-16">
        <InfoSection title="Overview">
          <p>{project.overview}</p>
        </InfoSection>

        {cs?.background && (
          <InfoSection title="Background & Context">
            <p>{cs.background}</p>
          </InfoSection>
        )}

        {cs?.problemStatement && (
          <InfoSection title="Problem Statement">
            <p>{cs.problemStatement}</p>
          </InfoSection>
        )}

        {cs?.proposedSolution && (
          <InfoSection title="Proposed Solution">
            <p>{cs.proposedSolution}</p>
          </InfoSection>
        )}

        {cs?.objectives && cs.objectives.length > 0 && (
          <InfoSection title="Project Objectives">
            <p>The project aims to {cs.objectives.map((objective) => objective.charAt(0).toLowerCase() + objective.slice(1).replace(/[.!?]+$/, "")).join("; ")}.</p>
          </InfoSection>
        )}

        {cs?.role && (
          <InfoSection title="My Role & Responsibilities">
            <p>{cs.role}</p>
          </InfoSection>
        )}

        {cs?.team && cs.team.length > 0 && (
          <InfoSection title="Team & Collaborators">
            <p>{cs.team.join(", ")}</p>
          </InfoSection>
        )}

        {cs?.researchAndPlanning && (
          <InfoSection title="Research & Planning">
            <p>{cs.researchAndPlanning}</p>
          </InfoSection>
        )}

        {cs?.designProcess && (
          <InfoSection title="Design Process">
            <p>{cs.designProcess}</p>
          </InfoSection>
        )}

        {cs?.developmentProcess && (
          <InfoSection title="Development Process">
            <p>{cs.developmentProcess}</p>
          </InfoSection>
        )}

        {cs?.challenges && (
          <InfoSection title="Challenges & Solutions">
            <p>{cs.challenges}</p>
          </InfoSection>
        )}

        {cs?.results && (
          <InfoSection title="Results & Impact">
            <p>{cs.results}</p>
          </InfoSection>
        )}

        {cs?.lessonsLearned && (
          <InfoSection title="Lessons Learned">
            <p>{cs.lessonsLearned}</p>
          </InfoSection>
        )}

        <InfoSection title="Technology Stack" wide>
          <div className="flex flex-wrap gap-2">
            {project.technologies.map((t) => (
              <span
                key={t}
                className="rounded-md border border-border px-3 py-1 font-mono text-xs"
              >
                {t}
              </span>
            ))}
          </div>
        </InfoSection>
      </article>

      {(showLiveAccess || manualUrl) && (
        <div
          className={`mx-auto grid w-full gap-6 px-6 pb-14 md:px-10 md:pb-20 ${showLiveAccess && manualUrl ? "max-w-[1100px] md:grid-cols-2" : "max-w-[620px]"}`}
        >
          {showLiveAccess && project.liveUrl && (
            <AccessCard
              id="try-it-live"
              titleId="try-it-live-title"
              media={
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/qr/${project.slug}.svg`}
                  alt={`QR code that opens ${project.title} live`}
                  width={176}
                  height={176}
                  className="size-32 rounded-md bg-white p-2"
                />
              }
              eyebrow={customCopy ? customCopy.eyebrow : isBeta ? "Open source \u00b7 Live \u00b7 Beta" : "Live"}
              title={`Try ${project.title} live`}
              body={
                customCopy
                  ? customCopy.body
                  : isBeta
                    ? "Scan the QR code or use the link to open the running app. This is an open-source project, and I\u2019d be glad to have beta-testers \u2014 try it out and tell me what you think."
                    : "Scan the QR code or use the link to open the running app."
              }
            >
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block break-all font-mono text-[13px] underline underline-offset-4"
              >
                {project.liveUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}
              </a>
              <div className="mt-auto flex w-full flex-col gap-2 pt-4">
                <Button asChild className="w-full rounded-full">
                  <a href={project.liveUrl} target="_blank" rel="noopener noreferrer">
                    Open Live App
                    <ArrowUpRight aria-hidden="true" />
                  </a>
                </Button>
                {isBeta && (
                  <Button asChild variant="outline" className="w-full rounded-full">
                    <Link href="/contact">Become a Beta-Tester</Link>
                  </Button>
                )}
              </div>
            </AccessCard>
          )}

          {manualUrl && (
            <AccessCard
              id="user-manual"
              titleId="user-manual-title"
              media={
                <div className="flex size-32 flex-col items-center justify-center gap-2 rounded-md bg-muted text-muted-foreground">
                  <FileText aria-hidden="true" className="size-12" strokeWidth={1.25} />
                  <span className="font-mono text-xs tracking-wide">PDF</span>
                </div>
              }
              eyebrow="Guide · PDF"
              title="User Manual"
              body={`A step-by-step guide to using ${project.title}. Read it in your browser or download a copy.`}
            >
              <div className="mt-auto flex w-full flex-col gap-2 pt-4">
                <Button asChild className="w-full rounded-full">
                  <a href={manualUrl} download>
                    <Download aria-hidden="true" />
                    Download PDF
                  </a>
                </Button>
                <Button asChild variant="outline" className="w-full rounded-full">
                  <a href={manualUrl} target="_blank" rel="noopener noreferrer">
                    Open PDF
                    <ArrowUpRight aria-hidden="true" />
                  </a>
                </Button>
              </div>
            </AccessCard>
          )}
        </div>
      )}

      {related.length > 0 && (
        <section className="mx-auto w-full max-w-[1100px] border-t border-border/60 px-6 py-12 md:px-10 md:py-16">
          <h2 className="mb-6 text-xl font-medium tracking-tight">Related Projects</h2>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {related.map((p) => (
              <ProjectCard key={p.slug} project={p} compact />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
