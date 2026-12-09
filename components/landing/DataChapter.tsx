"use client";

import { m, useInView, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Database, KeyRound, ServerCog, ShieldCheck, Smartphone, Wallet } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ENDPOINTS, type EndpointMeta } from "@/lib/coingecko/registry";
import { cn } from "@/lib/utils";
import { ChapterHeading } from "./Chapter";
import { useCountUp } from "./landingData";

const ALL = Object.values(ENDPOINTS);
const PAID = ALL.filter((e) => e.plan === "paid").length;
const EASE = [0.16, 1, 0.3, 1] as const;

const GROUPS: {
  title: string;
  blurb: string;
  dot: string;
  glow: string;
  scan: string;
  match: (e: EndpointMeta) => boolean;
}[] = [
  {
    title: "Onchain · Solana DEX",
    blurb: "Pools, prices, holders and candles for the memecoin feed",
    dot: "bg-honey",
    glow: "hover:ring-honey/40 hover:shadow-[0_20px_60px_-30px_var(--honey)]",
    scan: "via-honey/[0.07]",
    match: (e) => e.path.startsWith("/onchain"),
  },
  {
    title: "Tokenized assets",
    blurb: "Stocks, ETFs, gold and pre-IPO, by issuer and venue",
    dot: "bg-sky-400",
    glow: "hover:ring-sky-400/40 hover:shadow-[0_20px_60px_-30px_#38bdf8]",
    scan: "via-sky-400/[0.07]",
    match: (e) => e.id.startsWith("rwa_"),
  },
  {
    title: "Market & coins",
    blurb: "The whole market, categories, charts and currencies",
    dot: "bg-safe",
    glow: "hover:ring-safe/40 hover:shadow-[0_20px_60px_-30px_var(--safe)]",
    scan: "via-safe/[0.07]",
    match: (e) => !e.path.startsWith("/onchain") && !e.id.startsWith("rwa_"),
  },
];

const FLOW = [
  { Icon: Database, title: "CoinGecko API", body: `${ALL.length} endpoints, Pro plan` },
  {
    Icon: ServerCog,
    title: "Tailswipe server",
    body: "Caches, cross-checks and scores. Your key never leaves it.",
  },
  { Icon: Smartphone, title: "Your card", body: "Summary, score, chart, red flags in plain words" },
  { Icon: Wallet, title: "Your wallet", body: "Jupiter quote, you approve. Non-custodial." },
];
/** One beat per step, plus a rest before the pulse starts again. */
const BEAT_MS = 1100;

/** The data path, animated: a pulse of light travels card to card while the section is on screen. */
function Flow() {
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { margin: "-15% 0px" });
  const reduced = useReducedMotion() ?? false;
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!inView || reduced) return;
    const id = setInterval(() => setStep((s) => (s + 1) % (FLOW.length + 1)), BEAT_MS);
    return () => clearInterval(id);
  }, [inView, reduced]);

  return (
    <ol ref={ref} className="grid gap-6 md:grid-cols-4 md:gap-8" aria-label="How data reaches you">
      {FLOW.map((f, i) => {
        const lit = !reduced && step === i;
        return (
          <m.li
            key={f.title}
            initial={reduced ? false : { opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-10% 0px" }}
            transition={{ duration: 0.6, delay: i * 0.12, ease: EASE }}
            className="group relative"
          >
            <div
              className={cn(
                "bg-card relative flex h-full items-start gap-3 overflow-hidden rounded-3xl p-5 ring-1 transition-[transform,box-shadow,background-color] duration-300 ease-out",
                "hover:ring-sol-teal/50 hover:-translate-y-1.5 hover:bg-[#12171a] hover:shadow-[0_24px_60px_-28px_var(--sol-teal)]",
                lit ? "ring-sol-teal/60 shadow-[0_0_40px_-12px_var(--sol-teal)]" : "ring-white/[0.07]",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "from-sol-teal/15 pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent to-60% transition-opacity duration-500",
                  lit ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                )}
              />
              <span
                className={cn(
                  "text-sol-teal relative grid size-10 shrink-0 place-items-center rounded-xl transition-all duration-300 group-hover:scale-110 group-hover:-rotate-6",
                  lit ? "bg-sol-teal/25 scale-110" : "bg-sol-teal/12",
                )}
              >
                <f.Icon className="size-5" aria-hidden />
              </span>
              <span className="relative">
                <span className="text-muted-foreground block font-mono text-[11px]">0{i + 1}</span>
                <span className="block font-bold">{f.title}</span>
                <span className="text-muted-foreground mt-0.5 block text-sm">{f.body}</span>
              </span>
            </div>
            {/* Connector to the next card: a line with a pulse running along it. */}
            {i < FLOW.length - 1 && (
              <span
                aria-hidden
                className="absolute z-10 max-md:top-full max-md:left-9 max-md:h-6 max-md:w-0.5 md:top-1/2 md:left-full md:h-0.5 md:w-8 md:-translate-y-1/2"
              >
                <span className="bg-sol-teal/20 absolute inset-0" />
                {lit && (
                  <span
                    key={step}
                    className="ts-pulse bg-sol-teal absolute size-2 rounded-full shadow-[0_0_10px_2px_var(--sol-teal)]"
                  />
                )}
              </span>
            )}
          </m.li>
        );
      })}
    </ol>
  );
}

function GroupCount({ n }: { n: number }) {
  const [ref, shown] = useCountUp(n, 1);
  return (
    <span ref={ref} className="text-muted-foreground ml-auto font-mono text-xs font-normal tabular-nums">
      {shown === null ? n : Math.round(shown)}
    </span>
  );
}

function EndpointGroup({ g, index }: { g: (typeof GROUPS)[number]; index: number }) {
  const reduced = useReducedMotion() ?? false;
  const list = ALL.filter(g.match);
  return (
    <m.div
      initial={reduced ? false : { opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10% 0px" }}
      transition={{ duration: 0.7, delay: index * 0.12, ease: EASE }}
      className={cn(
        "bg-card/70 group/g relative overflow-hidden rounded-[28px] p-5 ring-1 ring-white/[0.06] transition-[transform,box-shadow] duration-300 hover:-translate-y-1",
        g.glow,
      )}
    >
      {/* A soft scan line sweeps down the list, like a feed being read. */}
      {!reduced && (
        <m.span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-0 h-24 bg-gradient-to-b from-transparent to-transparent",
            g.scan,
          )}
          initial={{ top: "-25%" }}
          animate={{ top: "110%" }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "linear", delay: index * 1.5 }}
        />
      )}
      <h3 className="relative flex items-center gap-2 font-black">
        <span className="relative flex size-2" aria-hidden>
          <span
            className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60", g.dot)}
          />
          <span className={cn("relative inline-flex size-2 rounded-full", g.dot)} />
        </span>
        {g.title}
        <GroupCount n={list.length} />
      </h3>
      <p className="text-muted-foreground relative mt-1 text-sm">{g.blurb}</p>
      <ul className="relative mt-4 space-y-1.5">
        {list.map((e, k) => (
          <m.li
            key={e.id}
            initial={reduced ? false : { opacity: 0, x: -12 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: 0.25 + index * 0.1 + k * 0.045, ease: EASE }}
          >
            <a
              href={e.docs}
              target="_blank"
              rel="noreferrer"
              title={`${e.path}: ${e.purpose}`}
              className="group/e flex items-center gap-2 rounded-xl px-2.5 py-1.5 ring-1 ring-white/[0.05] transition-[transform,background-color,box-shadow] duration-200 hover:translate-x-1 hover:bg-white/[0.06] hover:ring-white/15"
            >
              <span
                className={cn(
                  "size-1.5 shrink-0 rounded-full opacity-40 transition-opacity group-hover/e:opacity-100",
                  g.dot,
                )}
                aria-hidden
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-mono text-[11px] text-white/80 transition-colors group-hover/e:text-white">
                  {e.path}
                </span>
                <span className="text-muted-foreground block truncate text-[11px]">{e.purpose}</span>
              </span>
              {e.plan === "paid" && (
                <span className="text-honey ring-honey/30 shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-black tracking-wider uppercase ring-1">
                  Paid
                </span>
              )}
              <ArrowUpRight
                className="text-muted-foreground size-3.5 shrink-0 -translate-x-1 opacity-0 transition-all group-hover/e:translate-x-0 group-hover/e:opacity-100"
                aria-hidden
              />
            </a>
          </m.li>
        ))}
      </ul>
    </m.div>
  );
}

/** Chapter 04: where every number comes from: the CoinGecko endpoints behind the app. */
export function DataChapter() {
  const reduced = useReducedMotion() ?? false;
  return (
    <section
      id="data"
      aria-labelledby="data-h"
      className="relative mx-auto w-full max-w-6xl scroll-mt-6 space-y-12 px-5 py-20 outline-none"
    >
      <div
        aria-hidden
        className="bg-sol-teal/[0.06] pointer-events-none absolute top-40 left-1/2 -z-10 h-[420px] w-[900px] -translate-x-1/2 rounded-full blur-3xl"
      />
      <ChapterHeading
        id="data-h"
        no="04"
        kicker="Under the hood"
        tone="teal"
        title="Every number is live."
        accent="Every source is named."
      >
        Nothing on a card is typed in by hand. Tailswipe reads {ALL.length} CoinGecko API endpoints ({PAID} of
        them paid-plan), cross-checks them, and turns them into scores you can read in a second. Every screen
        carries “Data by CoinGecko API”, and “Show API” in the app labels the endpoint behind each section.
      </ChapterHeading>

      <Flow />

      <div className="grid gap-4 lg:grid-cols-3">
        {GROUPS.map((g, i) => (
          <EndpointGroup key={g.title} g={g} index={i} />
        ))}
      </div>

      <m.ul
        initial={reduced ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5, ease: EASE }}
        className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-2 text-sm"
        aria-label="Trust"
      >
        <li className="flex items-center gap-1.5">
          <KeyRound className="text-sol-teal size-4" aria-hidden /> API key stays on the server
        </li>
        <li className="flex items-center gap-1.5">
          <ShieldCheck className="text-safe size-4" aria-hidden /> Non-custodial: you sign every buy
        </li>
        <li className="flex items-center gap-1.5">
          <Database className="text-honey size-4" aria-hidden /> Open source, MIT licensed
        </li>
      </m.ul>
    </section>
  );
}
