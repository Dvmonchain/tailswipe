import { ArrowRight, Database, KeyRound, ServerCog, ShieldCheck, Smartphone, Wallet } from "lucide-react";
import { ENDPOINTS, type EndpointMeta } from "@/lib/coingecko/registry";
import { cn } from "@/lib/utils";
import { ChapterHeading } from "./Chapter";

const ALL = Object.values(ENDPOINTS);

const GROUPS: { title: string; blurb: string; dot: string; match: (e: EndpointMeta) => boolean }[] = [
  {
    title: "Onchain · Solana DEX",
    blurb: "Pools, prices, holders and candles for the memecoin feed",
    dot: "bg-honey",
    match: (e) => e.path.startsWith("/onchain"),
  },
  {
    title: "Tokenized assets",
    blurb: "Stocks, ETFs, gold and pre-IPO, by issuer and venue",
    dot: "bg-sky-400",
    match: (e) => e.id.startsWith("rwa_"),
  },
  {
    title: "Market & coins",
    blurb: "The whole market, categories, charts and currencies",
    dot: "bg-safe",
    match: (e) => !e.path.startsWith("/onchain") && !e.id.startsWith("rwa_"),
  },
];

const FLOW = [
  { Icon: Database, title: "CoinGecko API", body: `${ALL.length} endpoints, Pro plan` },
  { Icon: ServerCog, title: "Tailswipe server", body: "Caches, cross-checks and scores. Your key never leaves it." },
  { Icon: Smartphone, title: "Your card", body: "Summary, score, chart, red flags in plain words" },
  { Icon: Wallet, title: "Your wallet", body: "Jupiter quote, you approve. Non-custodial." },
];

/** Chapter 04: where every number comes from: the CoinGecko endpoints behind the app. */
export function DataChapter() {
  const paid = ALL.filter((e) => e.plan === "paid").length;
  return (
    <section
      id="data"
      aria-labelledby="data-h"
      className="relative mx-auto w-full max-w-6xl scroll-mt-6 space-y-10 px-5 py-20 outline-none"
    >
      <ChapterHeading id="data-h" no="04" kicker="Under the hood" tone="teal" title="Every number is live." accent="Every source is named.">
        Nothing on a card is typed in by hand. Tailswipe reads {ALL.length} CoinGecko API endpoints ({paid} of them paid-plan),
        cross-checks them, and turns them into scores you can read in a second. Every screen carries “Data by CoinGecko API”,
        and “Show API” in the app labels the endpoint behind each section.
      </ChapterHeading>

      <ol className="grid gap-3 md:grid-cols-4" aria-label="How data reaches you">
        {FLOW.map((f, i) => (
          <li key={f.title} className="bg-card relative flex items-start gap-3 rounded-3xl p-5 ring-1 ring-white/[0.07]">
            <span className="bg-sol-teal/12 text-sol-teal grid size-10 shrink-0 place-items-center rounded-xl">
              <f.Icon className="size-5" aria-hidden />
            </span>
            <span>
              <span className="text-muted-foreground block font-mono text-[11px]">0{i + 1}</span>
              <span className="block font-bold">{f.title}</span>
              <span className="text-muted-foreground mt-0.5 block text-sm">{f.body}</span>
            </span>
            {i < FLOW.length - 1 && (
              <ArrowRight
                className="text-muted-foreground/60 absolute top-1/2 -right-3 z-10 size-4 -translate-y-1/2 max-md:hidden"
                aria-hidden
              />
            )}
          </li>
        ))}
      </ol>

      <div className="grid gap-4 lg:grid-cols-3">
        {GROUPS.map((g) => {
          const list = ALL.filter(g.match);
          return (
            <div key={g.title} className="bg-card/70 rounded-[28px] p-5 ring-1 ring-white/[0.06]">
              <h3 className="flex items-center gap-2 font-black">
                <span className={cn("size-2 rounded-full", g.dot)} aria-hidden />
                {g.title}
                <span className="text-muted-foreground ml-auto font-mono text-xs font-normal">{list.length}</span>
              </h3>
              <p className="text-muted-foreground mt-1 text-sm">{g.blurb}</p>
              <ul className="mt-4 space-y-1.5">
                {list.map((e) => (
                  <li key={e.id}>
                    <a
                      href={e.docs}
                      title={`${e.path}: ${e.purpose}`}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex items-center gap-2 rounded-xl px-2.5 py-1.5 ring-1 ring-white/[0.05] hover:bg-white/[0.04]"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-[11px] text-white/85">{e.path}</span>
                        <span className="text-muted-foreground block truncate text-[11px]">{e.purpose}</span>
                      </span>
                      {e.plan === "paid" && (
                        <span className="text-honey ring-honey/30 shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-black tracking-wider uppercase ring-1">
                          Paid
                        </span>
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <ul className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-2 text-sm" aria-label="Trust">
        <li className="flex items-center gap-1.5">
          <KeyRound className="text-sol-teal size-4" aria-hidden /> API key stays on the server
        </li>
        <li className="flex items-center gap-1.5">
          <ShieldCheck className="text-safe size-4" aria-hidden /> Non-custodial: you sign every buy
        </li>
        <li className="flex items-center gap-1.5">
          <Database className="text-honey size-4" aria-hidden /> Open source, MIT licensed
        </li>
      </ul>
    </section>
  );
}
