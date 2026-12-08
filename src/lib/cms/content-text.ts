interface PlainTextNode {
  text?: string;
  content?: PlainTextNode[];
}

/** Flattens Tiptap JSON into plain text, for reading-time estimates and excerpts. */
export function tiptapToPlainText(node: PlainTextNode | null | undefined): string {
  if (!node) return "";
  if (typeof node.text === "string") return node.text;
  if (Array.isArray(node.content)) {
    return node.content.map(tiptapToPlainText).join(" ");
  }
  return "";
}

export function estimateReadingTime(content: Record<string, unknown>): string {
  const words = tiptapToPlainText(content as PlainTextNode).trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.ceil(words / 200));
  return `${minutes} MIN READ`;
}

interface RichNode extends PlainTextNode {
  type?: string;
  attrs?: { src?: string };
  content?: RichNode[];
}

/** The article as headings and paragraphs, in reading order, for the magazine layout. */
export function tiptapToBlocks(node: RichNode | null | undefined): { type: "heading" | "text"; text: string }[] {
  if (!node) return [];
  if (node.type === "heading" || node.type === "paragraph" || node.type === "codeBlock") {
    // marks split a sentence into several text nodes, which join without added spaces
    const text = (node.content ?? []).map((child) => child.text ?? " ").join("").replace(/\s+/g, " ").trim();
    return text ? [{ type: node.type === "heading" ? "heading" : "text", text }] : [];
  }
  return (node.content ?? []).flatMap(tiptapToBlocks);
}

/** Every picture placed in the article. */
export function tiptapImages(node: RichNode | null | undefined): string[] {
  if (!node) return [];
  if (node.type === "image") return node.attrs?.src ? [node.attrs.src] : [];
  return (node.content ?? []).flatMap(tiptapImages);
}
