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
    ring: "ring-honey/30 hover:ring-honey/70 focus-visible:ring-honey",
    glow: "from-honey/20",
    shadow:
      "hover:shadow-[0_28px_70px_-26px_color-mix(in_oklab,var(--honey)_55%,transparent)] focus-visible:shadow-[0_28px_70px_-26px_color-mix(in_oklab,var(--honey)_55%,transparent)]",
    line: "via-honey/60",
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
    ring: "ring-sky-400/30 hover:ring-sky-400/70 focus-visible:ring-sky-400",
    glow: "from-sky-400/20",
    shadow:
      "hover:shadow-[0_28px_70px_-26px_rgb(56_189_248/0.5)] focus-visible:shadow-[0_28px_70px_-26px_rgb(56_189_248/0.5)]",
    line: "via-sky-400/60",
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
    ring: "ring-safe/30 hover:ring-safe/70 focus-visible:ring-safe",
    glow: "from-safe/15",
    shadow:
      "hover:shadow-[0_28px_70px_-26px_color-mix(in_oklab,var(--safe)_50%,transparent)] focus-visible:shadow-[0_28px_70px_-26px_color-mix(in_oklab,var(--safe)_50%,transparent)]",
    line: "via-safe/60",
    icon: "bg-safe/15 text-safe",
    visual: "analyst",
  },
] as const;

/**
 * The little picture on each card. All three are bottom-aligned on the same baseline (the hairline
 * under them), and each wakes up on hover: bars grow, chips lift in turn, rows fill out.
 */
function Visual({ kind }: { kind: (typeof PILLARS)[number]["visual"] }) {
  if (kind === "safety")
    return (
      <div aria-hidden className="flex items-end gap-2">
        {(
          [
            ["bg-safe", 92],
            ["bg-safe", 78],
            ["bg-warn", 54],
            ["bg-danger", 21],
          ] as const
        ).map(([c, v], i) => (
          <span key={i} className="flex w-7 flex-col items-center gap-1">
            <span className="text-muted-foreground font-mono text-[10px] leading-none tabular-nums">{v}</span>
            <span
              className={cn(
                "w-full origin-bottom rounded-t-md rounded-b-[3px] transition-transform duration-500 ease-out motion-safe:group-hover:scale-y-[1.12] motion-safe:group-focus-visible:scale-y-[1.12]",
                c,
              )}
              style={{ height: `${Math.round(v * 0.46)}px`, transitionDelay: `${i * 50}ms` }}
            />
          </span>
        ))}
      </div>
    );
  if (kind === "stocks")
    return (
      <div aria-hidden className="flex flex-wrap items-end gap-1.5">
        {["TSLA", "NVDA", "SPY", "Gold", "Kalshi"].map((s, i) => (
          <span
            key={s}
            className="rounded-lg bg-white/[0.06] px-2.5 py-1.5 font-mono text-[11px] leading-none font-semibold ring-1 ring-white/10 transition-[transform,background-color,box-shadow] duration-300 ease-out group-hover:bg-sky-400/10 group-hover:ring-sky-400/40 motion-safe:group-hover:-translate-y-1 motion-safe:group-focus-visible:-translate-y-1"
            style={{ transitionDelay: `${i * 40}ms` }}
          >
            {s}
          </span>
        ))}
      </div>
    );
  return (
    <div aria-hidden className="w-full space-y-2">
      {[0.9, 0.72, 0.55, 0.4].map((w, i) => (
        <span key={i} className="flex items-center gap-2.5">
          <span className="bg-safe size-1.5 shrink-0 rounded-full" />
          <span className="h-1.5 flex-1">
            <span
              className="block h-full origin-left rounded-full bg-white/15 transition-[transform,background-color] duration-500 ease-out group-hover:bg-white/25 motion-safe:group-hover:scale-x-[1.08] motion-safe:group-focus-visible:scale-x-[1.08]"
              style={{ width: `${w * 100}%`, transitionDelay: `${i * 50}ms` }}
            />
          </span>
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
                "group bg-card relative flex h-full flex-col overflow-hidden rounded-[28px] p-6 shadow-[0_10px_30px_-18px_rgb(0_0_0/0.8)] ring-1 transition-[box-shadow,transform] duration-300 ease-out outline-none focus-visible:ring-2 motion-safe:hover:-translate-y-1.5 motion-safe:focus-visible:-translate-y-1.5",
                p.ring,
                p.shadow,
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent to-60% opacity-60 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100",
                  p.glow,
                )}
              />
              {/* A light sweep along the top edge on hover. */}
              <span
                aria-hidden
                className={cn(
                  "pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100",
                  p.line,
                )}
              />
              <span className="relative flex items-center justify-between">
                <span
                  className={cn(
                    "grid size-11 place-items-center rounded-2xl transition-transform duration-300 ease-out motion-safe:group-hover:scale-110 motion-safe:group-hover:-rotate-6",
                    p.icon,
                  )}
                >
                  <p.Icon className="size-5" aria-hidden />
                </span>
                <span className="text-muted-foreground group-hover:text-foreground rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-white/10 transition-colors duration-300">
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
              {/* Pinned to the bottom so every card's picture, baseline and "See how" line up. */}
              <span className="relative mt-auto block pt-6">
                <span className="flex items-end md:h-16">
                  <Visual kind={p.visual} />
                </span>
                <span aria-hidden className="mt-4 block h-px bg-white/10" />
                <span className="text-foreground mt-4 flex items-center gap-1.5 text-sm font-bold">
                  See how
                  <ArrowRight
                    className="size-4 transition-transform duration-300 motion-safe:group-hover:translate-x-1.5"
                    aria-hidden
                  />
                </span>
              </span>
            </SectionLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
