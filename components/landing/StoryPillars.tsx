import { ArrowRight, BarChart3, Flame, Landmark } from "lucide-react";
import { SectionLink } from "@/components/landing/SectionLink";
import { cn } from "@/lib/utils";

/**
 * Right under the hero: the whole product in three cards, so a visitor knows what Tailswipe is
 * before scrolling (memecoins · tokenized real-world assets · Analyst mode). Each opens its chapter.
 */
const PILLARS = [
  {
    to: "how-it-works",
    Icon: Flame,
    eyebrow: "Swipe · Memecoins",
    title: "The wild long tail, made readable",
    body: "Trending, fresh and safer-pick Solana tokens as cards. Every one gets a 0–100 Safety Score from CoinGecko onchain data. Red flags are hidden by default.",
    tag: "Safety Score",
    ring: "ring-honey/30 hover:ring-honey/60",
    glow: "from-honey/20",
    icon: "bg-honey/15 text-honey",
    visual: "safety",
  },
  {
    to: "stocks",
    Icon: Landmark,
    eyebrow: "Swipe · Real-world assets",
    title: "Tesla, Nvidia, gold, the S&P 500",
    body: "Tokenized stocks, ETFs, commodities and pre-IPO shares on Solana, from 13 issuers. A Quality Score shows which version is worth your $1.",
    tag: "Quality Score",
    ring: "ring-sky-400/30 hover:ring-sky-400/60",
    glow: "from-sky-400/20",
    icon: "bg-sky-400/15 text-sky-300",
    visual: "stocks",
  },
  {
    to: "analyst",
    Icon: BarChart3,
    eyebrow: "Analyst mode",
    title: "The whole board, one screen",
    body: "Screen about 1,450 Solana assets across every class. Compare up to three, export to CSV, and read the market by category.",
    tag: "Screener",
    ring: "ring-safe/30 hover:ring-safe/60",
    glow: "from-safe/15",
    icon: "bg-safe/15 text-safe",
    visual: "analyst",
  },
] as const;

function Visual({ kind }: { kind: (typeof PILLARS)[number]["visual"] }) {
  if (kind === "safety")
    return (
      <div aria-hidden className="flex items-end gap-1.5">
        {[
          ["bg-safe", 92],
          ["bg-safe", 78],
          ["bg-warn", 54],
          ["bg-danger", 21],
        ].map(([c, v], i) => (
          <span key={i} className="flex flex-col items-center gap-1">
            <span className={cn("w-6 rounded-md", c)} style={{ height: `${Number(v) * 0.5}px` }} />
            <span className="text-muted-foreground font-mono text-[10px]">{v}</span>
          </span>
        ))}
      </div>
    );
  if (kind === "stocks")
    return (
      <div aria-hidden className="flex flex-wrap gap-1.5">
        {["TSLA", "NVDA", "SPY", "Gold", "Kalshi"].map((s) => (
          <span
            key={s}
            className="rounded-md bg-white/[0.06] px-2 py-1 font-mono text-[11px] font-semibold ring-1 ring-white/10"
          >
            {s}
          </span>
        ))}
      </div>
    );
  return (
    <div aria-hidden className="w-full space-y-1">
      {[0.9, 0.72, 0.55, 0.4].map((w, i) => (
        <span key={i} className="flex items-center gap-2">
          <span className="bg-safe size-1.5 rounded-full" />
          <span className="h-1.5 rounded-full bg-white/15" style={{ width: `${w * 100}%` }} />
        </span>
      ))}
    </div>
  );
}

export function StoryPillars() {
  return (
    <section aria-labelledby="pillars-h" className="mx-auto w-full max-w-6xl px-5 pb-20">
      <h2 id="pillars-h" className="sr-only">
        What Tailswipe does
      </h2>
      <ul className="grid gap-4 md:grid-cols-3">
        {PILLARS.map((p) => (
          <li key={p.to}>
            <SectionLink
              to={p.to}
              className={cn(
                "group bg-card relative flex h-full flex-col overflow-hidden rounded-[28px] p-6 ring-1 transition-[box-shadow,transform] duration-300 hover:-translate-y-1",
                p.ring,
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent to-60% opacity-70",
                  p.glow,
                )}
              />
              <span className="relative flex items-center justify-between">
                <span className={cn("grid size-11 place-items-center rounded-2xl", p.icon)}>
                  <p.Icon className="size-5" aria-hidden />
                </span>
                <span className="text-muted-foreground rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-white/10">
                  {p.tag}
                </span>
              </span>
              <span className="text-muted-foreground relative mt-5 text-xs font-bold tracking-[0.16em] uppercase">
                {p.eyebrow}
              </span>
              <span className="relative mt-1.5 text-2xl leading-tight font-black tracking-tight">
                {p.title}
              </span>
              <span className="text-muted-foreground relative mt-2 text-sm text-pretty">{p.body}</span>
              <span className="relative mt-6 flex min-h-[52px] items-end">
                <Visual kind={p.visual} />
              </span>
              <span className="text-foreground relative mt-5 inline-flex items-center gap-1.5 text-sm font-bold">
                See how{" "}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
              </span>
            </SectionLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
