import { ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import type { SafetyLevel } from "@/lib/safety/score";
import { cn } from "@/lib/utils";

export const LEVEL_META: Record<SafetyLevel, { label: string; className: string; Icon: typeof ShieldCheck }> = {
  green: { label: "Looks OK", className: "bg-safe/15 text-safe ring-safe/30", Icon: ShieldCheck },
  yellow: { label: "Caution", className: "bg-warn/15 text-warn ring-warn/30", Icon: ShieldAlert },
  red: { label: "High risk", className: "bg-danger/15 text-danger ring-danger/30", Icon: ShieldX },
};

/** Safety level pill: icon + label + score. Color is never the only signal. */
export function SafetyBadge({
  level,
  score,
  size = "md",
  className,
}: {
  level: SafetyLevel;
  score?: number;
  size?: "sm" | "md";
  className?: string;
}) {
  const { label, className: tone, Icon } = LEVEL_META[level];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm",
        tone,
        className,
      )}
      aria-label={score === undefined ? `Safety: ${label}` : `Safety: ${label}, score ${score} out of 100`}
    >
      <Icon aria-hidden className={size === "sm" ? "size-3.5" : "size-4"} />
      <span>{label}</span>
      {score !== undefined && <span className="font-mono tabular-nums opacity-80">{score}</span>}
    </span>
  );
}
