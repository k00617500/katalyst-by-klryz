import Link from "next/link";
import { BookMarked } from "lucide-react";
import { coverColorFor } from "@/lib/journal-cover";
import { cn } from "@/lib/utils";

export interface JournalBook {
  slug: string;
  title: string;
  date: string;
  category: string;
  excerpt: string;
  author: string;
  readingTime: string;
  coverImage?: string;
  coverColor?: string | null;
}

export const formatDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** A slim book spine, colour-coded per journal. Used by the list view and the admin preview. */
export function BookSpine({ book, className }: { book: Pick<JournalBook, "slug" | "title" | "author" | "date" | "coverColor">; className?: string }) {
  const color = coverColorFor(book.slug, book.coverColor);
  return (
    <div className={cn("book-spine relative flex h-14 items-center gap-3 rounded-[3px] px-4 md:h-16 md:px-6", className)} style={{ background: color.bg, color: color.onBg }}>
      <span className="hidden w-28 shrink-0 truncate text-[11px] font-semibold tracking-wide uppercase opacity-80 sm:block">{book.author}</span>
      <span className="min-w-0 flex-1 truncate text-center text-sm font-semibold tracking-tight md:text-base">{book.title}</span>
      <span className="flex shrink-0 items-center gap-2 font-mono text-[10px] opacity-80"><time dateTime={book.date}>{formatDate(book.date)}</time><BookMarked className="size-4" /></span>
    </div>
  );
}

/** The cover: plain white paper with a lowercase Inter title in the journal's colour, or its cover image. */
export function CoverPaper({ book, className }: { book: Pick<JournalBook, "slug" | "title" | "coverImage" | "coverColor">; className?: string }) {
  const color = coverColorFor(book.slug, book.coverColor);
  return (
    <div className={cn("relative overflow-hidden rounded-md bg-white shadow-md", className)}>
      {book.coverImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={book.coverImage} alt="" className="size-full object-cover" />
      ) : (
        <>
          <span className="absolute top-0 left-0 h-1.5 w-full" style={{ background: color.bg }} />
          <p className="absolute inset-x-[10%] top-[14%] text-[clamp(1.1rem,2.6vw,1.9rem)] leading-[1.05] font-semibold tracking-tight lowercase" style={{ color: color.ink, fontFamily: "var(--font-inter), ui-sans-serif, system-ui, sans-serif" }}>{book.title}</p>
          <span className="absolute bottom-[8%] left-[10%] text-[10px] tracking-wide text-neutral-400 lowercase" style={{ fontFamily: "var(--font-inter), ui-sans-serif" }}>the katalyst · journal</span>
        </>
      )}
    </div>
  );
}

/** A translucent folder with the cover tucked inside, for the grid view. */
export function FolderCard({ book }: { book: JournalBook }) {
  return (
    <Link href={`/journal/${book.slug}`} className="folder group block focus-visible:outline-2 focus-visible:outline-brand">
      <div className="relative aspect-[5/4]">
        <div className="absolute inset-x-0 top-[16%] bottom-0 rounded-2xl bg-neutral-300/30 ring-1 ring-white/20 dark:bg-white/10" />
        <CoverPaper book={book} className="folder-cover absolute inset-x-[13%] top-[3%] h-[80%]" />
        <div className="folder-front absolute inset-x-0 bottom-0 h-[56%] rounded-2xl border border-white/50 bg-white/30 shadow-lg backdrop-blur-md dark:border-white/20 dark:bg-white/10">
          <span className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent" />
        </div>
      </div>
      <div className="mt-4 space-y-1 px-1">
        <h3 className="text-lg leading-snug font-medium tracking-tight transition-colors group-hover:text-brand-ink">{book.title}</h3>
        <p className="font-mono text-xs text-muted-foreground"><time dateTime={book.date}>{formatDate(book.date)}</time> · {book.readingTime}{book.category ? ` · ${book.category}` : ""}</p>
      </div>
    </Link>
  );
}
