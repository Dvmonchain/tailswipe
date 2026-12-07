import type { Metadata } from "next";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { LiveStats } from "@/components/LiveStats";
import { AppShell } from "@/components/shell/AppShell";
import { ENDPOINTS } from "@/lib/coingecko/registry";
import { SAFETY_CONFIG } from "@/lib/safety/config";

export const metadata: Metadata = {
  title: "How it works · Tailswipe",
  description: "How Tailswipe scores token safety with CoinGecko onchain data and buys through Jupiter.",
};

const FACTOR_COPY: Record<keyof typeof SAFETY_CONFIG.weights, [string, string]> = {
  gtScore: [
    "GeckoTerminal score",
    "CoinGecko's own 0–100 trust score for the token: pool quality, transactions, creation and info.",
  ],
  liquidity: [
    "Liquidity depth",
    "How much money sits in the pool. Thin pools swing wildly and are hard to exit.",
  ],
  age: ["Pool age", "Brand-new pools are where most rugs happen. Older is safer."],
  holders: ["Holder spread", "How many holders there are, and how much the top 10 own."],
  txHealth: [
    "Trading health",
    "A healthy mix of buys and sells. Lots of buys and no sells is a warning sign.",
  ],
  volatility: ["Volatility", "Extreme 1h or 24h price moves. We use the worse of the two."],
};

const FLAGS = [
  ["Honeypot", "CoinGecko flags the token as a honeypot (you can buy but not sell)."],
  ["Freeze authority", "The creator can freeze your tokens in your wallet."],
  ["Mint authority", "The creator can print unlimited new tokens."],
  [
    "Very low liquidity",
    `Less than $${(SAFETY_CONFIG.hard.minLiquidityUsd / 1000).toFixed(0)}K in the pool.`,
  ],
  [
    "No sells",
    `More than ${SAFETY_CONFIG.hard.honeypotPatternMinBuys} buys in 24h and zero sells: a classic honeypot pattern.`,
  ],
] as const;

export default function HowItWorks() {
  const w = SAFETY_CONFIG.weights;
  return (
    <AppShell>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 pt-6">
        <main className="prose-sm flex-1 space-y-10 pb-12">
          <section className="space-y-3">
            <h1 className="text-4xl font-black tracking-tight">How Tailswipe works</h1>
            <p className="text-muted-foreground text-lg">
              Tailswipe turns CoinGecko&apos;s onchain data into one card per token: a safety badge you can
              read, a short summary and prices in your currency. Buying goes through Jupiter and your own
              wallet.
            </p>
          </section>

          <section id="safety" className="scroll-mt-6 space-y-4">
            <h2 className="text-2xl font-bold tracking-tight">The Safety Score ({SAFETY_CONFIG.version})</h2>
            <p className="text-muted-foreground">
              Every token gets a score from 0 to 100 built from six factors.{" "}
              <b className="text-safe">Safer</b> is {SAFETY_CONFIG.levels.green}+,{" "}
              <b className="text-warn">Caution</b> is {SAFETY_CONFIG.levels.yellow}–
              {SAFETY_CONFIG.levels.green - 1}, and anything lower is <b className="text-danger">High risk</b>
              . High-risk tokens are hidden unless you turn them on.
            </p>
            <ul className="divide-border border-border divide-y rounded-2xl border">
              {(Object.keys(w) as (keyof typeof w)[]).map((k) => (
                <li key={k} className="flex gap-4 p-4">
                  <span className="w-12 shrink-0 font-mono text-lg font-semibold tabular-nums">
                    {Math.round(w[k] * 100)}%
                  </span>
                  <div>
                    <p className="font-medium">{FACTOR_COPY[k][0]}</p>
                    <p className="text-muted-foreground text-sm">{FACTOR_COPY[k][1]}</p>
                  </div>
                </li>
              ))}
            </ul>
            <h3 className="text-lg font-semibold">Hard red flags</h3>
            <p className="text-muted-foreground">
              Any one of these makes a token High risk, whatever else it scores, and caps it at{" "}
              {SAFETY_CONFIG.hardFlagScoreCap}.
            </p>
            <ul className="space-y-2">
              {FLAGS.map(([t, d]) => (
                <li key={t} className="bg-danger/5 rounded-xl p-3 text-sm">
                  <b className="text-danger">{t}</b>: {d}
                </li>
              ))}
            </ul>
            <h3 className="text-lg font-semibold">Honest about missing data</h3>
            <p className="text-muted-foreground">
              When CoinGecko doesn&apos;t know something, we don&apos;t guess. Missing factors are left out
              and the rest re-weighted. If more than{" "}
              {Math.round(SAFETY_CONFIG.lowConfidenceMissingWeight * 100)}% of the weight is missing, the
              badge says &ldquo;low confidence&rdquo; and can&apos;t be green.
            </p>
            <p className="border-border text-muted-foreground rounded-xl border p-3 text-sm">
              A green badge is not a promise. These are new, small tokens, and prices can go to zero.
              Tailswipe is not financial advice.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-bold tracking-tight">Summaries</h2>
            <p className="text-muted-foreground">
              Each card has a summary of 40 words or fewer, written only from the data on the card. When an AI
              key is configured, Claude writes it; otherwise a fixed template does. Summaries never give
              advice, and money amounts are shown in your own currency.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-bold tracking-tight">Buying</h2>
            <ol className="text-muted-foreground list-decimal space-y-1.5 pl-5">
              <li>
                Swipe right (or tap Buy). The buy sheet shows a live Jupiter quote, the price impact and the
                fee.
              </li>
              <li>Tap Buy. Jupiter builds the swap for your wallet address.</li>
              <li>Your wallet asks you to approve. Nothing moves until you do.</li>
              <li>Jupiter sends it to Solana, and you get a Solscan link.</li>
            </ol>
            <p className="text-muted-foreground">
              Buys are capped at $100 and paid in SOL or USDC. Tailswipe never holds your keys or funds. If
              your SOL can&apos;t cover the amount plus fees, we stop you and say how much to add.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-bold tracking-tight">Data sources</h2>
            <p className="text-muted-foreground">
              All market and safety data comes from the CoinGecko API (onchain / GeckoTerminal endpoints),
              cached on our server and shared by every user. Turn on <b>Show the API</b> in settings to see
              which endpoint powers each part of the screen.
            </p>
            <ul className="border-border space-y-1 rounded-2xl border p-4 font-mono text-xs">
              {Object.values(ENDPOINTS).map((e) => (
                <li key={e.id} className="flex flex-wrap justify-between gap-x-3">
                  <a
                    href={e.docs}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sol-teal hover:underline"
                  >
                    {e.path}
                  </a>
                  <span className="text-muted-foreground font-sans">{e.purpose}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="space-y-3">
            <h2 className="text-2xl font-bold tracking-tight">Live stats</h2>
            <LiveStats />
          </section>
        </main>

        <footer className="border-border text-muted-foreground flex flex-wrap items-center justify-between gap-2 border-t py-4 text-xs">
          <span>Not financial advice. Long-tail tokens are high risk.</span>
          <CoinGeckoAttribution />
        </footer>
      </div>
    </AppShell>
  );
}
