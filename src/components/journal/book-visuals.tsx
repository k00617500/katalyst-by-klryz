import { coverColorFor, initialsOf } from "@/lib/journal-cover";
import { profile } from "@/data/profile";
import { MagazineCover } from "@/components/journal/magazine";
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
  coverCredit?: string;
  photos?: { src: string; credit?: string }[];
  blocks?: { type: "heading" | "text"; text: string }[];
  coverColor?: string | null;
  /** Plain text of the article, for the flipbook's pages. */
  body?: string;
}

export const formatDate = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** A slim book spine, colour-coded per journal. Used by the list view and the admin preview. */
export function BookSpine({ book, className }: { book: Pick<JournalBook, "slug" | "title" | "author" | "date" | "coverColor">; className?: string }) {
  const color = coverColorFor(book.slug, book.coverColor);
  return (
    <div className={cn("book-spine relative flex h-14 items-center gap-3 rounded-[3px] px-4 md:h-16 md:px-6", className)} style={{ background: color.css, color: color.onBg }}>
      <span className="hidden w-28 shrink-0 truncate text-[11px] font-semibold tracking-wide uppercase opacity-80 sm:block">{initialsOf(profile.name)}</span>
      <span className="min-w-0 flex-1 truncate text-center text-sm font-semibold tracking-tight md:text-base">{book.title}</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/katalyst-logo.png" alt="" className="size-7 shrink-0 rounded-md md:size-8" />
    </div>
  );
}

/** The portrait magazine cover, for the admin preview and the folders. */
export function CoverPaper({ book, className }: { book: Pick<JournalBook, "slug" | "title" | "coverImage" | "coverColor">; className?: string }) {
  return <MagazineCover book={book} className={cn("aspect-[3/4]", className)} />;
}

/** A translucent folder with a portrait magazine tucked inside, for the grid view. Opens the flipbook. */
export function FolderCard({ book, onOpen }: { book: JournalBook; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="folder group block w-full text-left focus-visible:outline-2 focus-visible:outline-brand">
      <div className="relative mx-auto aspect-[1/0.92] w-full max-w-[17rem]">
        <div className="absolute inset-x-0 top-[14%] bottom-0 rounded-2xl bg-neutral-300/30 ring-1 ring-white/20 dark:bg-white/10" />
        <MagazineCover book={book} className="folder-cover absolute top-0 left-1/2 aspect-[3/4] w-[56%] -translate-x-1/2" />
        <div className="folder-front absolute inset-x-0 bottom-0 h-[52%] rounded-2xl border border-white/50 bg-white/30 shadow-lg backdrop-blur-md dark:border-white/20 dark:bg-white/10">
          <span className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/80 to-transparent" />
        </div>
      </div>
      <div className="mx-auto mt-4 max-w-[17rem] space-y-1 px-1">
        <h3 className="text-base leading-snug font-medium tracking-tight transition-colors group-hover:text-brand-ink">{book.title}</h3>
        <p className="font-mono text-xs text-muted-foreground"><time dateTime={book.date}>{formatDate(book.date)}</time> · {book.readingTime}{book.category ? ` · ${book.category}` : ""}</p>
      </div>
    </button>
  );
}
