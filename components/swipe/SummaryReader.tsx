import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/** The "15-second read": the summary lights up word by word, like reading along. */
export const READ_MS = 15_000;

/**
 * Words start dimmed (still readable, never hidden) and brighten in reading
 * order, paced to finish in ~15 s. CSS-only, so it costs no JS per frame and
 * renders identically on server and client. Reduced motion: shown fully lit.
 */
export function SummaryReader({
  text,
  active,
  source,
  className,
}: {
  text: string;
  active: boolean;
  source: "ai" | "template";
  className?: string;
}) {
  const words = text.split(/\s+/).filter(Boolean);
  const step = Math.min(320, Math.floor((READ_MS * 0.85) / Math.max(1, words.length)));
  return (
    <div className={cn("rounded-2xl bg-white/[0.04] p-3.5 ring-1 ring-white/[0.06] ring-inset", className)}>
      <p className="mb-1.5 flex items-center justify-between text-[11px] font-semibold tracking-wider uppercase">
        <span className="flex items-center gap-1 text-honey">
          <Sparkles aria-hidden className="size-3" />
          {source === "ai" ? "AI summary" : "15-second read"}
        </span>
        {active && (
          <span className="relative h-1 w-16 overflow-hidden rounded-full bg-white/10" aria-hidden>
            <span className="ts-progress absolute inset-0 rounded-full bg-honey" />
          </span>
        )}
      </p>
      <p className="text-[15px] leading-relaxed text-pretty">
        {words.map((w, i) => (
          <span
            key={i}
            className={active ? "ts-word" : undefined}
            style={active ? { animationDelay: `${i * step}ms` } : undefined}
          >
            {w}{" "}
          </span>
        ))}
      </p>
    </div>
  );
}
