import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Code2,
  Coins,
  Flame,
  Link2,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { CometMark } from "@/components/brand/CometMark";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { LivePreview } from "@/components/landing/LivePreview";
import { Logo } from "@/components/Logo";
import { LiveTicker } from "@/components/shell/LiveTicker";

const GESTURES = [
  {
    Icon: ArrowLeft,
    verb: "Nope",
    tone: "text-danger bg-danger/10 ring-danger/30",
    title: "Swipe left to skip",
    body: "Not feeling it? Flick it away. Risky tokens are hidden before you even see them.",
  },
  {
    Icon: ArrowRight,
    verb: "Snipe",
    tone: "text-honey bg-honey/10 ring-honey/30",
    title: "Swipe right to buy $1",
    body: "A real micro-buy through Jupiter on Solana. You always confirm in your own wallet. Capped at $100.",
  },
  {
    Icon: ArrowUp,
    verb: "Dig in",
    tone: "text-sol-teal bg-sol-teal/10 ring-sol-teal/30",
    title: "Swipe up for details",
    body: "Chart, holders, liquidity and every reason behind the score, in plain English.",
  },
] as const;

const FEATURES = [
  {
    Icon: ShieldCheck,
    title: "A safety score you can read",
    body: "Green, yellow or red from mint authority, liquidity, holder spread, pool age and GeckoTerminal trust data. Every point is explained.",
  },
  {
    Icon: Sparkles,
    title: "15-second read",
    body: "Live pool data turned into one short paragraph: what it is, how it trades, the main risk. Words light up as you read.",
  },
  {
    Icon: Link2,
    title: "Every card is a Blink",
    body: "Share any token to X or Discord as a Solana Action. Friends buy $1, $5 or $10 right from the post.",
  },
  {
    Icon: Coins,
    title: "Your money, your currency",
    body: "Naira, shillings, cedis, rand, rupees and 10 more. Tiny prices shown cleanly: $0.0₄123, not 0.0000123.",
  },
  {
    Icon: Flame,
    title: "Watchlist and streaks",
    body: "Star tokens to track without buying. Keep your daily streak and count the rugs you dodged.",
  },
  {
    Icon: Code2,
    title: "Show the API",
    body: "One toggle labels every section with the exact CoinGecko endpoint behind it. Nothing is a black box.",
  },
] as const;

export default function Landing() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4">
        <Logo animated />
        <nav className="flex items-center gap-1 text-sm sm:gap-4">
          <Link href="/how-it-works" className="px-2 text-muted-foreground hover:text-foreground max-[400px]:hidden">
            How it works
          </Link>
          <Link href="/saved" className="px-2 text-muted-foreground hover:text-foreground max-sm:hidden">
            Watchlist
          </Link>
          <Link
            href="/swipe"
            className="rounded-full bg-honey px-4 py-2 font-bold text-honey-foreground hover:brightness-110"
          >
            Open app
          </Link>
        </nav>
      </header>
      <LiveTicker />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-5 pt-10 pb-16 md:grid-cols-[1.15fr_1fr] md:pt-16">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-20 left-1/2 -z-10 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-honey/[0.07] blur-3xl"
          />
          <div>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-muted-foreground ring-1 ring-white/[0.08]">
              <span className="relative flex size-2" aria-hidden>
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-honey opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-honey" />
              </span>
              Live trending GeckoTerminal pools on Solana
            </p>
            <h1 className="text-[44px] leading-[0.98] font-black tracking-tight text-balance sm:text-7xl">
              Swipe the long tail.{" "}
              <span className="ts-honey-text">Snipe what&apos;s next.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-pretty text-muted-foreground">
              Fresh Solana tokens, one card at a time, like your favourite short-video feed. Read the 15-second
              summary, check the safety score, then swipe right to buy just $1. Rugs are filtered out before
              they reach you.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/swipe"
                className="inline-flex items-center gap-2 rounded-full bg-honey px-7 shadow-[0_8px_40px_-8px] shadow-honey/60 py-3.5 text-base font-black text-honey-foreground hover:brightness-110"
              >
                <Zap className="size-5 fill-current" aria-hidden /> Start swiping
              </Link>
              <Link
                href="/how-it-works"
                className="rounded-full px-4 py-3 text-sm font-semibold text-muted-foreground ring-1 ring-white/10 hover:text-foreground"
              >
                How the safety score works
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground" aria-label="Highlights">
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-safe" aria-hidden /> Risky tokens hidden by default
              </li>
              <li className="flex items-center gap-1.5">
                <Zap className="size-4 text-honey" aria-hidden /> $1 buys via Jupiter
              </li>
              <li className="flex items-center gap-1.5">
                <Link2 className="size-4 text-sol-teal" aria-hidden /> Every card is a Solana Blink
              </li>
            </ul>
          </div>

          {/* Phone with the live card */}
          <div className="relative mx-auto w-full max-w-[360px]">
            <div aria-hidden className="absolute inset-x-6 top-10 bottom-0 -z-10 rounded-[56px] bg-honey/20 blur-3xl" />
            <div className="relative rounded-[48px] bg-[#0b0b0f] p-3 shadow-2xl ring-1 ring-white/10">
              <div className="mx-auto mb-2 flex h-6 w-28 items-center justify-center gap-1.5 rounded-full bg-black text-[10px] font-black tracking-widest text-honey ring-1 ring-white/[0.06]">
                <span className="size-1.5 animate-pulse rounded-full bg-honey" aria-hidden /> LIVE
              </div>
              <LivePreview />
            </div>
            <span
              aria-hidden
              className="absolute top-28 -left-6 -rotate-12 rounded-xl bg-danger/15 px-3 py-1.5 text-sm font-black tracking-widest text-danger ring-2 ring-danger/50 backdrop-blur max-sm:-left-2"
            >
              NOPE
            </span>
            <span
              aria-hidden
              className="absolute top-48 -right-6 rotate-12 rounded-xl bg-honey/15 px-3 py-1.5 text-sm font-black tracking-widest text-honey ring-2 ring-honey/60 backdrop-blur max-sm:-right-2"
            >
              SNIPE
            </span>
          </div>
        </section>

        {/* Gestures */}
        <section className="mx-auto w-full max-w-6xl px-5 py-14" aria-labelledby="how-it-plays">
          <h2 id="how-it-plays" className="text-3xl font-black tracking-tight sm:text-4xl">
            Three gestures. <span className="text-muted-foreground">That&apos;s the whole app.</span>
          </h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {GESTURES.map((g) => (
              <li key={g.verb} className="rounded-[28px] bg-card p-6 ring-1 ring-white/[0.06]">
                <span className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-black tracking-wide ring-1 ${g.tone}`}>
                  <g.Icon className="size-4" aria-hidden />
                  {g.verb.toUpperCase()}
                </span>
                <h3 className="mt-5 text-xl font-bold">{g.title}</h3>
                <p className="mt-2 text-muted-foreground">{g.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Features */}
        <section className="mx-auto w-full max-w-6xl px-5 py-14" aria-labelledby="features">
          <h2 id="features" className="text-3xl font-black tracking-tight sm:text-4xl">
            Built for people new to the long tail.
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <li key={f.title} className="rounded-[28px] bg-surface p-6 ring-1 ring-white/[0.06]">
                <span className="grid size-11 place-items-center rounded-2xl bg-honey/10 text-honey">
                  <f.Icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
                <p className="mt-1.5 text-[15px] text-muted-foreground">{f.body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* Closing CTA */}
        <section className="mx-auto w-full max-w-6xl px-5 pt-6 pb-16">
          <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-br from-honey/20 via-card to-card p-8 ring-1 ring-honey/25 sm:p-12">
            <CometMark
              animated
              className="pointer-events-none absolute -right-6 -bottom-8 w-64 opacity-30 sm:w-96"
            />
            <h2 className="relative max-w-lg text-3xl font-black tracking-tight sm:text-5xl">
              Your next favourite token is one swipe away.
            </h2>
            <p className="relative mt-3 max-w-md text-muted-foreground">
              No sign-up. Connect a Solana wallet only when you want to buy.
            </p>
            <Link
              href="/swipe"
              className="relative mt-7 inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 font-bold text-background hover:opacity-90"
            >
              Open Tailswipe <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 border-t border-white/[0.06] px-5 py-6 text-xs text-muted-foreground sm:flex-row">
        <p>Built in Lagos for everyone. Not financial advice. Long-tail tokens are high risk.</p>
        <CoinGeckoAttribution />
      </footer>
    </div>
  );
}
