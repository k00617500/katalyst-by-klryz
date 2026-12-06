import { cn } from "@/lib/utils";

/**
 * The waving memoji, brought to life the way iOS animates its Memoji stickers: the artwork is split into
 * body / head / hand layers, and each one moves on its own soft, overlapping curve. The head sways a beat behind the
 * body, the hand waves with a decaying swing, the eyes blink, and every few seconds it laughs, winks or blushes.
 * It is pure SVG + CSS (see `.mj-*` in globals.css), so it costs no JavaScript and respects reduced motion.
 */
const W = 180;
const H = 185;
const HEAD = "M0 0H112V92Q100 100 86 104L72 108H48L34 110L16 120L0 124Z";
const HAND = "M116 22H178V80H116Z";
const BODY = `M0 0H${W}V${H}H0Z ${HEAD} ${HAND}`;
const SRC = "/memoji-wave.png";

export function MemojiWave({ className }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="A friendly memoji waving hello" className={cn("mj block h-auto w-full overflow-visible", className)}>
      <defs>
        <clipPath id="mj-body"><path clipRule="evenodd" d={BODY} /></clipPath>
        <clipPath id="mj-head"><path d={HEAD} /></clipPath>
        <clipPath id="mj-hand"><path d={HAND} /></clipPath>
        <linearGradient id="mj-lid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#efcdb1" />
          <stop offset="1" stopColor="#f7dcc3" />
        </linearGradient>
        <radialGradient id="mj-blush"><stop offset="0" stopColor="#ff6f8f" stopOpacity=".55" /><stop offset="1" stopColor="#ff6f8f" stopOpacity="0" /></radialGradient>
      </defs>

      <g className="mj-body">
        <image href={SRC} width={W} height={H} clipPath="url(#mj-body)" />

        <g className="mj-hand">
          <image href={SRC} width={W} height={H} clipPath="url(#mj-hand)" />
        </g>

        <g className="mj-head">
          <image href={SRC} width={W} height={H} clipPath="url(#mj-head)" />

          <ellipse className="mj-blush" cx="32" cy="76" rx="11" ry="7" fill="url(#mj-blush)" />
          <ellipse className="mj-blush" cx="86" cy="72" rx="11" ry="7" fill="url(#mj-blush)" />

          {/* eyelids: close from the top, and leave a soft lash line */}
          <g className="mj-lid mj-lid-l" style={{ transformOrigin: "42.5px 57px" }}>
            <ellipse cx="42.5" cy="62.5" rx="9" ry="6.4" fill="url(#mj-lid)" />
            <path d="M34 65.5Q42.5 70 51.5 64.5" fill="none" stroke="#3b2a26" strokeWidth="1.4" strokeLinecap="round" />
          </g>
          <g className="mj-lid mj-lid-r" style={{ transformOrigin: "75px 52px" }}>
            <ellipse cx="75" cy="58" rx="9.4" ry="6.6" fill="url(#mj-lid)" />
            <path d="M66.5 60.5Q75 65.5 83.5 58.5" fill="none" stroke="#3b2a26" strokeWidth="1.4" strokeLinecap="round" />
          </g>

          {/* big laughing mouth */}
          <g className="mj-laugh" style={{ transformOrigin: "62px 79px" }}>
            <path d="M48 79Q62 83 76 77Q74 93 62 94Q50 93 48 79Z" fill="#2a0e10" />
            <path d="M49.5 79.4Q62 83.2 74.6 77.6L74 80.2Q62 84.6 50 81.6Z" fill="#f3f1ee" />
            <path d="M54 90Q62 85.5 70 89Q66 94 62 94Q57 94 54 90Z" fill="#e0707a" />
          </g>
        </g>
      </g>

      <g className="mj-hearts" fill="#ff4d79">
        <path className="mj-heart mj-heart-1" d="M100 30c-3-5-10-1-6 4l6 6 6-6c4-5-3-9-6-4z" />
        <path className="mj-heart mj-heart-2" d="M122 36c-2-3-6-1-4 2l4 4 4-4c2-3-2-5-4-2z" />
        <path className="mj-heart mj-heart-3" d="M80 24c-2-3-6-1-4 2l4 4 4-4c2-3-2-5-4-2z" />
      </g>
    </svg>
  );
}
