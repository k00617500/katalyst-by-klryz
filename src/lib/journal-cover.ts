export interface CoverColor {
  id: string;
  label: string;
  /** Spine / accent colour. */
  bg: string;
  /** Text colour that reads on `bg`. */
  onBg: string;
  /** Title colour on the plain white cover paper (dark enough to read). */
  ink: string;
}

export const COVER_COLORS: CoverColor[] = [
  { id: "red", label: "Bright red", bg: "#ff2a1f", onBg: "#ffffff", ink: "#e01208" },
  { id: "green", label: "Neon green", bg: "#39ff14", onBg: "#06240a", ink: "#009a2a" },
  { id: "pink", label: "Hot pink", bg: "#ff2d95", onBg: "#ffffff", ink: "#f0197f" },
  { id: "orange", label: "Orange", bg: "#ff7a00", onBg: "#1f0f00", ink: "#e86500" },
  { id: "blue", label: "Blue", bg: "#1f4dff", onBg: "#ffffff", ink: "#1d3fe0" },
  { id: "brown", label: "Brown", bg: "#7a4a2b", onBg: "#ffffff", ink: "#7a4a2b" },
];

/** The stored colour if it is valid, otherwise a stable "random" one per journal. */
export function coverColorFor(slug: string, stored?: string | null): CoverColor {
  const chosen = COVER_COLORS.find((color) => color.id === stored);
  if (chosen) return chosen;
  let hash = 0;
  for (let i = 0; i < slug.length; i++) hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  return COVER_COLORS[hash % COVER_COLORS.length];
}
