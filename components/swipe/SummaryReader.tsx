import { ChevronDown, Sparkles } from "lucide-react";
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
  maxLines = 0,
  onMore,
}: {
  text: string;
  active: boolean;
  source: "ai" | "template";
  className?: string;
  /**
   * Show only this many whole lines on short cards (0 = all). Never cut mid-word with "…": the last
   * line fades out and a "Read all" button opens the full text.
   */
  maxLines?: number;
  /** Opens the full text (shown when the text is clamped). */
  onMore?: () => void;
}) {
  const words = text.split(/\s+/).filter(Boolean);
  const step = Math.min(320, Math.floor((READ_MS * 0.85) / Math.max(1, words.length)));
  return (
    <div
      className={cn(
        "rounded-2xl bg-white/[0.04] ring-1 ring-white/[0.06] ring-inset",
        // Tighter when clamped, so one more whole line fits on short cards.
        maxLines > 0 ? "px-3.5 py-2.5" : "p-3.5",
        className,
      )}
    >
      <p
        className={cn(
          "flex items-center justify-between text-[11px] font-semibold tracking-wider uppercase",
          maxLines > 0 ? "mb-1" : "mb-1.5",
        )}
      >
        <span className="text-honey flex items-center gap-1 whitespace-nowrap">
          <Sparkles aria-hidden className="size-3" />
          {source === "ai" ? "AI summary" : "15-second read"}
        </span>
        <span className="flex items-center gap-2">
          {active && (
            <span
              className="relative h-1 w-12 overflow-hidden rounded-full bg-white/10 max-[360px]:hidden"
              aria-hidden
            >
              <span className="ts-progress bg-honey absolute inset-0 rounded-full" />
            </span>
          )}
          {maxLines > 0 && onMore && (
            <button
              type="button"
              data-no-drag
              onClick={onMore}
              className="text-foreground focus-visible:ring-ring -my-1 flex shrink-0 items-center gap-0.5 rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold tracking-wider whitespace-nowrap normal-case outline-none hover:bg-white/15 focus-visible:ring-2"
            >
              Read all <ChevronDown className="size-3" aria-hidden />
            </button>
          )}
        </span>
      </p>
      <p
        data-summary-text
        className={cn(
          "text-[15px] leading-relaxed text-pretty",
          // Whole lines only, the last one fading out: no mid-sentence "…".
          maxLines > 0 &&
            "overflow-hidden [mask-image:linear-gradient(to_bottom,black_calc(100%-1.2em),transparent)]",
        )}
        style={maxLines > 0 ? { maxHeight: `${maxLines * 1.625}em` } : undefined}
      >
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
