import type { SafetyLevel } from "@/lib/safety/score";
import { cn } from "@/lib/utils";
import { LEVEL_META } from "./SafetyBadge";

const RING: Record<SafetyLevel, string> = {
  green: "var(--safe)",
  yellow: "var(--warn)",
  red: "var(--danger)",
};

/**
 * Circular Safety Score: the ring fills to the score, the level is written
 * out underneath (colour is never the only signal).
 */
export function SafetyGauge({
  level,
  score,
  size = 64,
  className,
}: {
  level: SafetyLevel;
  score: number;
  size?: number;
  className?: string;
}) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const filled = Math.max(0.04, Math.min(1, score / 100)) * c;
  const { label, Icon } = LEVEL_META[level];
  return (
    <div
      className={cn("flex shrink-0 flex-col items-center gap-1", className)}
      role="img"
      aria-label={`Safety Score ${score} out of 100: ${label}`}
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg viewBox="0 0 64 64" className="size-full -rotate-90" aria-hidden>
          <circle cx="32" cy="32" r={r} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="6" />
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
        <span className="absolute inset-0 grid place-items-center font-mono text-lg font-bold tabular-nums">{score}</span>
      </div>
      <span
        className={cn(
          "inline-flex items-center gap-1 text-[11px] font-semibold tracking-wide uppercase",
          level === "green" ? "text-safe" : level === "yellow" ? "text-warn" : "text-danger",
        )}
      >
        <Icon className="size-3" aria-hidden />
        {label}
      </span>
    </div>
  );
}
