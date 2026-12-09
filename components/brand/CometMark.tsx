import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Tailswipe's mark: a starburst trailing a bee-striped comet tail ("tail" +
 * "swipe"). Original artwork, drawn in code. `animated` slides the stripes
 * along the tail (respects reduced motion via CSS).
 */
export function CometMark({ className, animated = false }: { className?: string; animated?: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 -2 120 80" className={cn("overflow-visible", className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}-tail`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--honey, #f6b72c)" />
          <stop offset="100%" stopColor="var(--honey-deep, #e8871e)" />
        </linearGradient>
        <radialGradient id={`${id}-star`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#fff7d6" />
          <stop offset="35%" stopColor="#ffd23f" />
          <stop offset="100%" stopColor="var(--honey-deep, #e8871e)" />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <path d={TAIL} />
        </clipPath>
      </defs>

      {/* Motion swooshes */}
      <path
        d="M44 16 C60 4 82 1 98 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.5"
      />
      <path
        d="M58 6 C68 2 78 1 86 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.3"
      />

      {/* Striped tail */}
      <path d={TAIL} fill={`url(#${id}-tail)`} />
      {/* Stripes follow the curve: a fat dashed centre-line clipped to the tail. */}
      <g clipPath={`url(#${id}-clip)`}>
        <path
          d={SPINE}
          fill="none"
          stroke="#1a1309"
          strokeWidth="40"
          strokeDasharray="8 9"
          className={cn(animated && "ts-stripes")}
        />
      </g>

      {/* Starburst */}
      <path d={STAR} fill={`url(#${id}-star)`} stroke="#1a1309" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** Tapered crescent from the star, arcing up, over and down to the right. */
const TAIL = "M26 45 C48 16 92 8 116 50 C118 56 118 62 117 68 C100 34 68 26 36 55 Z";
/** Centre-line of the tail, for the stripes. */
const SPINE = "M31 50 C54 21 96 16 117 59";

/** 8-point burst centred at (26, 50): long and short spikes alternate. */
const STAR = (() => {
  const cx = 26;
  const cy = 50;
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i - Math.PI / 2 + 0.18;
    const r = i % 2 === 0 ? (i % 4 === 0 ? 26 : 18) : 8;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(" L")} Z`;
})();
