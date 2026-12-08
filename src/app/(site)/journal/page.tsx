import type { Metadata } from "next";
import { GlowPageHeader } from "@/components/sections/glow-page-header";
import { PersonalShelf } from "@/components/shelf/personal-shelf-loader";
import { listPublishedPosts, type PostWithRelations } from "@/lib/cms/posts";
import { estimateReadingTime, tiptapImages, tiptapToBlocks, tiptapToPlainText } from "@/lib/cms/content-text";
import { photosFor, type JournalPhoto } from "@/data/journal-photos";

export const metadata: Metadata = {
  title: "Journal",
  description: "Technical notes, product observations, and startup lessons.",
};

// A post's own pictures come first; without any, pictures about its topic are used.
const picturesOf = (post: PostWithRelations): JournalPhoto[] => {
  const own = [post.cover_image, ...tiptapImages(post.content as Parameters<typeof tiptapImages>[0])].filter((src): src is string => Boolean(src));
  return own.length ? [...new Set(own)].map((src) => ({ src })) : photosFor(post.slug, post.title);
};

const toBook = (post: PostWithRelations) => ({
  slug: post.slug,
  title: post.title,
  // a bare date, not a full ISO timestamp
  date: (post.published_at ?? post.created_at).slice(0, 10),
  category: post.category?.name ?? "",
  excerpt: post.excerpt ?? "",
  author: post.author?.display_name ?? "Meryll Klaryze",
  coverImage: picturesOf(post)[0]?.src,
  coverCredit: picturesOf(post)[0]?.credit,
  photos: picturesOf(post),
  blocks: tiptapToBlocks(post.content as Parameters<typeof tiptapToBlocks>[0]).slice(0, 60),
  coverColor: post.cover_color ?? null,
  body: tiptapToPlainText(post.content as Parameters<typeof tiptapToPlainText>[0]).replace(/\s+/g, " ").trim().slice(0, 4200),
  readingTime: estimateReadingTime(post.content),
});

export default async function JournalPage() {
  // every published journal lives on the shelf
  const { posts } = await listPublishedPosts({ pageSize: 60 });

  return (
    <>
      <GlowPageHeader
        eyebrow="Journal"
        title="Notes from the work."
        description="Thoughts on building software, designing with purpose, and learning along the way."
      />
      <section id="desk" className="container-page scroll-mt-24 pt-10 pb-16 md:pt-16 md:pb-24" aria-label="The journal shelf in 3D">
        <PersonalShelf books={posts.map(toBook)} />
      </section>
    </>
  );
}
