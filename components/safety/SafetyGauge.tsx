import type { SafetyLevel } from "@/lib/safety/score";
import { cn } from "@/lib/utils";
import { LEVEL_META } from "./SafetyBadge";

const RING: Record<SafetyLevel, string> = {
  green: "var(--safe)",
  yellow: "var(--warn)",
  red: "var(--danger)",
};

/** Level words for the Asset Quality Score (RWAs), used in screen-reader text and details. */
export const QUALITY_LABEL: Record<SafetyLevel, string> = { green: "Strong", yellow: "Fair", red: "Weak" };

/**
 * Circular Safety Score: the ring fills to the score, the level is written
 * out underneath (colour is never the only signal).
 */
export function SafetyGauge({
  level,
  score,
  size = 64,
  className,
  kind = "safety",
}: {
  level: SafetyLevel;
  score: number;
  size?: number;
  className?: string;
  /** "quality" = Asset Quality Score on tokenized stocks/ETFs/commodities. */
  kind?: "safety" | "quality";
}) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const filled = Math.max(0.04, Math.min(1, score / 100)) * c;
  const { Icon } = LEVEL_META[level];
  const label = kind === "quality" ? QUALITY_LABEL[level] : LEVEL_META[level].label;
  // RWA cards read "Quality" under the ring; the level shows as icon + score (not colour alone).
  const caption = kind === "quality" ? "Quality" : label;
  return (
    <div
      className={cn("flex shrink-0 flex-col items-center gap-1", className)}
      role="img"
      aria-label={`${kind === "quality" ? "Quality" : "Safety"} Score ${score} out of 100: ${label}`}
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox="0 0 64 64" className="size-full -rotate-90" aria-hidden>
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeWidth="6"
          />
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            stroke={RING[level]}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${filled} ${c}`}
            style={{ filter: `drop-shadow(0 0 6px ${RING[level]})` }}
          />
        </svg>
        <span className="absolute inset-0 grid place-items-center font-mono text-lg font-bold tabular-nums">
          {score}
        </span>
      </div>
      <span
        className={cn(
          "inline-flex items-center gap-1 text-[11px] font-semibold tracking-wide uppercase",
          level === "green" ? "text-safe" : level === "yellow" ? "text-warn" : "text-danger",
        )}
      >
        <Icon className="size-3" aria-hidden />
        {caption}
      </span>
    </div>
  );
}
