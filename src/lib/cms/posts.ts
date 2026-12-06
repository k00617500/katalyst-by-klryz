import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PostRow, PostStatus } from "@/types/database";

export interface PostWithRelations extends PostRow {
  category: { id: string; name: string; slug: string } | null;
  tags: { id: string; name: string; slug: string }[];
  author: { id: string; display_name: string } | null;
}

const POST_SELECT = `
  *,
  category:categories(id, name, slug),
  tags:post_tags(tag:tags(id, name, slug)),
  author:profiles(id, display_name)
`;

interface RawPostRow extends Omit<PostRow, never> {
  category: PostWithRelations["category"];
  author: PostWithRelations["author"];
  tags: { tag: { id: string; name: string; slug: string } | null }[] | null;
}

function isMissingColumn(error: { code?: string; message?: string }) {
  return error.code === "42703" || error.code === "PGRST204" || /cover_color/.test(error.message ?? "");
}

function normalizePost(row: RawPostRow): PostWithRelations {
  return {
    ...row,
    tags: (row.tags ?? []).map((t) => t.tag).filter((tag): tag is NonNullable<typeof tag> => Boolean(tag)),
  };
}

// ---- Admin (authenticated) ----

export interface AdminPostFilters {
  status?: PostStatus;
  search?: string;
  sort?: "newest" | "oldest" | "title";
}

export async function listAdminPosts(filters: AdminPostFilters = {}): Promise<PostWithRelations[]> {
  const supabase = await createClient();
  let query = supabase.from("posts").select(POST_SELECT);

  if (filters.status) query = query.eq("status", filters.status);
  if (filters.search) query = query.ilike("title", `%${filters.search}%`);

  switch (filters.sort) {
    case "oldest":
      query = query.order("created_at", { ascending: true });
      break;
    case "title":
      query = query.order("title", { ascending: true });
      break;
    default:
      query = query.order("created_at", { ascending: false });
  }

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(normalizePost);
}

export async function getAdminPostById(id: string): Promise<PostWithRelations | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("posts").select(POST_SELECT).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? normalizePost(data) : null;
}

export async function isSlugAvailable(slug: string, excludePostId?: string): Promise<boolean> {
  const supabase = await createClient();
  let query = supabase.from("posts").select("id").eq("slug", slug);
  if (excludePostId) query = query.neq("id", excludePostId);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return !data;
}

export interface PostInput {
  title: string;
  slug: string;
  excerpt?: string | null;
  content: Record<string, unknown>;
  cover_image?: string | null;
  cover_image_alt?: string | null;
  cover_color?: string | null;
  category_id?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  social_image?: string | null;
  tagIds?: string[];
}

export async function createDraftPost(input: PostInput, authorId: string): Promise<PostWithRelations> {
  const supabase = await createClient();
  const row: Record<string, unknown> = {
      title: input.title,
      slug: input.slug,
      excerpt: input.excerpt ?? null,
      content: input.content,
      cover_image: input.cover_image ?? null,
      cover_image_alt: input.cover_image_alt ?? null,
      category_id: input.category_id ?? null,
      seo_title: input.seo_title ?? null,
      seo_description: input.seo_description ?? null,
      social_image: input.social_image ?? null,
      author_id: authorId,
      status: "draft",
  };
  let { data, error } = await supabase.from("posts").insert(input.cover_color ? { ...row, cover_color: input.cover_color } : row).select(POST_SELECT).single();
  // The cover_color column comes from migration 0013; until it is applied, save without it.
  if (error && isMissingColumn(error) && input.cover_color) ({ data, error } = await supabase.from("posts").insert(row).select(POST_SELECT).single());

  if (error || !data) throw error;

  if (input.tagIds?.length) {
    await setPostTags(data.id, input.tagIds);
  }

  return normalizePost(data);
}

export async function updatePost(id: string, input: Partial<PostInput>): Promise<PostWithRelations> {
  const supabase = await createClient();
  const { tagIds, ...fields } = input;

  let { data, error } = await supabase.from("posts").update(fields).eq("id", id).select(POST_SELECT).single();
  if (error && isMissingColumn(error) && "cover_color" in fields) {
    const { cover_color: _ignored, ...rest } = fields;
    void _ignored;
    ({ data, error } = await supabase.from("posts").update(rest).eq("id", id).select(POST_SELECT).single());
  }

  if (error || !data) throw error;

  if (tagIds !== undefined) {
    await setPostTags(id, tagIds);
  }

  return normalizePost(data);
}

export async function setPostTags(postId: string, tagIds: string[]) {
  const supabase = await createClient();
  await supabase.from("post_tags").delete().eq("post_id", postId);
  if (tagIds.length) {
    await supabase.from("post_tags").insert(tagIds.map((tag_id) => ({ post_id: postId, tag_id })));
  }
}

export async function publishPost(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("posts")
    .update({ status: "published", published_at: new Date().toISOString(), scheduled_at: null })
    .eq("id", id);
  if (error) throw error;
}

export async function schedulePost(id: string, scheduledAt: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("posts")
    .update({ status: "scheduled", scheduled_at: scheduledAt, published_at: null })
    .eq("id", id);
  if (error) throw error;
}

export async function unschedulePost(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("posts").update({ status: "draft", scheduled_at: null }).eq("id", id);
  if (error) throw error;
}

export async function unpublishPost(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("posts").update({ status: "unpublished" }).eq("id", id);
  if (error) throw error;
}

export async function deletePost(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) throw error;
}

// ---- Public (anon, RLS-filtered to published) ----

export interface PublicPostListParams {
  page?: number;
  pageSize?: number;
  categorySlug?: string;
  search?: string;
}

// Scheduled posts go live even when the Vercel cron isn't running (e.g. CRON_SECRET not set on the project):
// public reads publish anything that is due first. Throttled so it costs at most one cheap RPC per 30s per instance.
let lastDueCheck = 0;
async function publishDueScheduledPosts(): Promise<void> {
  const now = Date.now();
  if (now - lastDueCheck < 30_000) return;
  lastDueCheck = now;
  try {
    await createAdminClient().rpc("publish_scheduled_posts");
  } catch {
    /* No service role here, or the database is unreachable: the cron (or a manual publish) still covers it. */
  }
}

export async function listPublishedPosts({
  page = 1,
  pageSize = 9,
  categorySlug,
  search,
}: PublicPostListParams = {}) {
  await publishDueScheduledPosts();
  const supabase = await createClient();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("posts")
    .select(POST_SELECT, { count: "exact" })
    .order("published_at", { ascending: false })
    .range(from, to);

  if (categorySlug) {
    const { data: category } = await supabase
      .from("categories")
      .select("id")
      .eq("slug", categorySlug)
      .maybeSingle();
    query = query.eq("category_id", category?.id ?? "00000000-0000-0000-0000-000000000000");
  }
  if (search) {
    query = query.or(`title.ilike.%${search}%,excerpt.ilike.%${search}%`);
  }

  const { data, error, count } = await query;
  if (error) throw error;

  return {
    posts: (data ?? []).map(normalizePost),
    total: count ?? 0,
    pageSize,
    page,
  };
}

export async function getPublishedPostBySlug(slug: string): Promise<PostWithRelations | null> {
  await publishDueScheduledPosts();
  const supabase = await createClient();
  const { data, error } = await supabase.from("posts").select(POST_SELECT).eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data ? normalizePost(data) : null;
}

/** For admin previews: bypasses the published-only anon policy because the caller is authenticated. */
export async function getAnyPostBySlug(slug: string): Promise<PostWithRelations | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("posts").select(POST_SELECT).eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data ? normalizePost(data) : null;
}

export async function recordPostView(postId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.from("post_views").insert({ post_id: postId });
}

export async function getAdjacentPosts(publishedAt: string) {
  const supabase = await createClient();
  const [{ data: prev }, { data: next }] = await Promise.all([
    supabase
      .from("posts")
      .select("title, slug")
      .lt("published_at", publishedAt)
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("posts")
      .select("title, slug")
      .gt("published_at", publishedAt)
      .order("published_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);
  return { previous: prev ?? null, next: next ?? null };
}

export async function getRelatedPosts(postId: string, categoryId: string | null, limit = 3) {
  if (!categoryId) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("posts")
    .select(POST_SELECT)
    .eq("category_id", categoryId)
    .neq("id", postId)
    .order("published_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map(normalizePost);
}
