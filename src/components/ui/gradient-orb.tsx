import type { CSSProperties } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/** [sky, ground, blob one, blob two, blob three, highlight] — soft, sunlit colours that blend well. */
const PALETTES: ReadonlyArray<readonly [string, string, string, string, string, string]> = [
  ["#ffd7b5", "#ff9d57", "#ff7a2f", "#ffc08a", "#ffb3c4", "#fff3e0"], // sunrise
  ["#ffe8f0", "#a8a8f4", "#ff9bb3", "#7b8cff", "#d9d2ff", "#ffffff"], // dusk
  ["#f3f0d2", "#3550c8", "#1b2f93", "#c8dc6a", "#8fb2ff", "#ffffff"], // ocean
  ["#fff3b0", "#9db79a", "#ffd000", "#d6e4ee", "#7ea58a", "#ffffff"], // sun and sage
  ["#ff9078", "#ffc7a8", "#ff5a4d", "#b9b6f2", "#ffd9bd", "#fff0e6"], // coral
  ["#9088e0", "#ffbd8d", "#6a5fd0", "#ffcaa0", "#f7a8c4", "#fff4ea"], // violet peach
  ["#bcd8ea", "#f4b66c", "#5f8450", "#92bde9", "#f58f3a", "#fffbe8"], // forest sky
  ["#ffd9df", "#f4e4ee", "#ff9fac", "#ffe3cb", "#dcbcf2", "#ffffff"], // rose
  ["#d9f6ea", "#4fb8a8", "#2f8f9d", "#bff2d6", "#e9fcff", "#ffffff"], // mint lagoon
  ["#35206a", "#e4609a", "#ff80ab", "#5c40d6", "#ffb56e", "#ffe1f0"], // night magenta
  ["#f5ffd2", "#b8e24e", "#8fd030", "#fff08c", "#ffffff", "#ffffff"], // lime
  ["#e2e9f6", "#f8bba2", "#8fa8da", "#ffd3bb", "#c8b4ea", "#ffffff"], // slate dawn
];

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * A round, slowly moving gradient — the "cover art" for a song. The seed (the song's id) picks a palette and turns
 * its hue, so every song looks different, and the same song always looks the same. With a cover, the song's art sits
 * in a round record in the middle and spins only while `spinning` is true. Size comes from --orb-size.
 */
export function GradientOrb({ seed, cover, title, spinning = false, size, className, style }: {
  seed: string; cover?: string; title?: string; spinning?: boolean; size?: string; className?: string; style?: CSSProperties;
}) {
  const h = hash(seed);
  const [sky, ground, one, two, three, light] = PALETTES[h % PALETTES.length];
  const turn = (((h >>> 8) % 7) - 3) * 28; // −84° … +84°
  const delay = -((h >>> 12) % 16);
  return (
    <span
      aria-hidden="true"
      className={cn("orb", className)}
      style={{
        "--o-sky": sky, "--o-ground": ground, "--o-1": one, "--o-2": two, "--o-3": three, "--o-light": light,
        "--orb-turn": `${turn}deg`,
        "--orb-delay": `${delay}s`,
        ...(size ? { "--orb-size": size } : null),
        ...style,
      } as CSSProperties}
    >
      <span className="orb-field">
        <span className="orb-blob" />
        <span className="orb-blob" />
        <span className="orb-blob" />
        <span className="orb-blob" />
      </span>
      {cover && (
        <span className="orb-disc" data-spin={spinning || undefined}>
          <Image src={cover} alt={title ? `${title} cover art` : ""} fill sizes="160px" loading="eager" unoptimized draggable={false} />
        </span>
      )}
    </span>
  );
}
