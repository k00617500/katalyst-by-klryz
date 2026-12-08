export interface CoverColor {
  id: string;
  label: string;
  kind: "solid" | "gradient" | "neutral";
  /** The four tones of the palette, darkest to lightest. */
  tones: [string, string, string, string];
  /** A four-band swatch for pickers. */
  swatch: string;
  /** Representative colour (used for accents and swatches). */
  bg: string;
  /** Gradient stops, left to right; a single stop for solid colours. */
  stops: string[];
  /** The full CSS background for the spine. */
  css: string;
  /** Text colour that reads on the spine. */
  onBg: string;
  /** Title colour on the plain white cover paper (dark enough to read). */
  ink: string;
}

const lum = (hex: string) => {
  const v = hex.replace("#", "");
  return (0.2126 * parseInt(v.slice(0, 2), 16) + 0.7152 * parseInt(v.slice(2, 4), 16) + 0.0722 * parseInt(v.slice(4, 6), 16)) / 255;
};

/** Every cover colour is one of these four-tone palettes. Tones are sorted dark to light: [0] darkest … [3] lightest. */
const palette = (id: string, label: string, raw: [string, string, string, string]): CoverColor => {
  const tones = [...raw].sort((a, b) => lum(a) - lum(b)) as CoverColor["tones"];
  return {
    id, label, kind: "gradient", bg: tones[1], stops: [tones[1], tones[0]],
    css: `linear-gradient(100deg, ${tones[1]}, ${tones[0]})`,
    onBg: tones[3], ink: tones[0], tones,
    swatch: `linear-gradient(180deg, ${tones[0]} 0 25%, ${tones[1]} 25% 50%, ${tones[2]} 50% 75%, ${tones[3]} 75%)`,
  };
};

export const COVER_COLORS: CoverColor[] = [
  palette("deepsea", "Deep sea", ["#123659", "#4e8f9e", "#88c79c", "#edf6c0"]),
  palette("dusk", "Dusk", ["#293865", "#843056", "#8dccb8", "#c6fde4"]),
  palette("citrus", "Citrus sky", ["#fbfdd9", "#d1d760", "#50a2c8", "#334e91"]),
  palette("midnight", "Midnight", ["#151c2b", "#324f66", "#5a93a5", "#d3ebe2"]),
  palette("sorbet", "Sorbet", ["#feeeb9", "#b4d7cc", "#8da7c3", "#f5731f"]),
  palette("plum", "Plum sun", ["#522d5e", "#85436f", "#f2a97f", "#fed38d"]),
  palette("harbor", "Harbor", ["#0a6285", "#4d8fba", "#98d5ff", "#fdf0c6"]),
  palette("lagoon", "Lagoon", ["#2a7a72", "#56a69c", "#aeeed3", "#fff5b0"]),
  palette("bay", "Sunny bay", ["#05619b", "#8ad0f9", "#f5e868", "#fdd340"]),
  palette("ember", "Ember", ["#96282a", "#e65944", "#ec8232", "#fdab36"]),
];

// Journals that picked one of the original colours keep a sensible match.
const LEGACY: Record<string, string> = { red: "ember", green: "lagoon", pink: "dusk", orange: "sorbet", blue: "harbor", brown: "plum", maroon: "plum", navy: "midnight", forest: "deepsea", cream: "citrus", slate: "midnight", charcoal: "midnight", sunset: "ember", ocean: "bay", aurora: "dusk", lime: "citrus" };

/** The stored colour if it is valid, otherwise a stable "random" one per journal. */
export function coverColorFor(slug: string, stored?: string | null): CoverColor {
  const chosen = COVER_COLORS.find((color) => color.id === stored || color.id === (stored ? LEGACY[stored] : undefined));
  if (chosen) return chosen;
  let hash = 0;
  for (let i = 0; i < slug.length; i++) hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  return COVER_COLORS[hash % COVER_COLORS.length];
}

/** A stable number from a slug, for picking typography and ornaments per book. */
export function slugSeed(slug: string): number {
  let hash = 7;
  for (let i = 0; i < slug.length; i++) hash = (hash * 33 + slug.charCodeAt(i)) >>> 0;
  return hash;
}

/** "Meryll Klaryze A. Polaron" -> "M.K.A.P" */
export function initialsOf(name: string): string {
  return name.split(/\s+/).filter(Boolean).map((word) => word[0].toUpperCase()).join(".");
}
