import { ArrowRight, Link2, ShieldCheck, Zap } from "lucide-react";
import Link from "next/link";
import { CometMark } from "@/components/brand/CometMark";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { CurrencySelect } from "@/components/CurrencySelect";
import { Billboard } from "@/components/landing/Billboard";
import { Broadcast } from "@/components/landing/Broadcast";
import { LivePreview } from "@/components/landing/LivePreview";
import { OceanFooter } from "@/components/landing/OceanFooter";
import { SectionLink } from "@/components/landing/SectionLink";
import { WatchlistExplainer } from "@/components/landing/WatchlistExplainer";
import { Logo } from "@/components/Logo";
import { LiveTicker } from "@/components/shell/LiveTicker";

export default function Landing() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4">
        <Logo animated />
        <nav className="flex items-center gap-1 text-sm sm:gap-4">
          <SectionLink
            to="how-it-works"
            className="text-muted-foreground hover:text-foreground px-2 max-sm:hidden"
          >
            How it works
          </SectionLink>
          <SectionLink
            to="watchlist"
            className="text-muted-foreground hover:text-foreground px-2 max-sm:hidden"
          >
            Watchlist
          </SectionLink>
          <CurrencySelect className="w-[84px]" />
          <Link
            href="/swipe"
            className="bg-honey text-honey-foreground rounded-full px-4 py-2 font-bold whitespace-nowrap hover:brightness-110"
          >
            Open app
          </Link>
        </nav>
      </header>
      {/* Phones: the same section links, one tap away */}
      <nav aria-label="On this page" className="-mt-2 flex justify-center gap-2 px-5 pb-3 text-sm sm:hidden">
        <SectionLink
          to="how-it-works"
          className="text-muted-foreground active:text-foreground rounded-full px-3.5 py-1.5 font-semibold ring-1 ring-white/10"
        >
          How it works
        </SectionLink>
        <SectionLink
          to="watchlist"
          className="text-muted-foreground active:text-foreground rounded-full px-3.5 py-1.5 font-semibold ring-1 ring-white/10"
        >
          Watchlist
        </SectionLink>
      </nav>
      <LiveTicker />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-5 pt-10 pb-16 md:grid-cols-[1.15fr_1fr] md:pt-16">
          <div
            aria-hidden
            className="bg-honey/[0.07] pointer-events-none absolute -top-20 left-1/2 -z-10 h-[520px] w-[820px] -translate-x-1/2 rounded-full blur-3xl"
          />
          <div>
            <p className="bg-surface text-muted-foreground mb-5 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-white/[0.08]">
              <span className="relative flex size-2" aria-hidden>
                <span className="bg-honey absolute inline-flex size-full animate-ping rounded-full opacity-60" />
                <span className="bg-honey relative inline-flex size-2 rounded-full" />
              </span>
              Live trending Solana pools · Data by CoinGecko API
            </p>
            <h1 className="text-[44px] leading-[0.98] font-black tracking-tight text-balance sm:text-7xl">
              Swipe the long tail. <span className="ts-honey-text">Skip the rugs.</span>
            </h1>
            <p className="text-muted-foreground mt-6 max-w-xl text-lg text-pretty">
              Fresh Solana tokens, one card at a time, like your favourite short-video feed. Read the
              15-second summary, check the safety score, then swipe right to buy just $1. Risky tokens are
              flagged and hidden by default.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/swipe"
                className="group bg-honey text-honey-foreground relative isolate inline-flex items-center gap-2 overflow-hidden rounded-full px-7 py-3.5 text-base font-black shadow-[0_8px_40px_-8px_color-mix(in_oklch,var(--honey)_60%,transparent)] transition-shadow duration-500 hover:shadow-[0_10px_44px_-6px_color-mix(in_oklch,var(--safe)_70%,transparent)] focus-visible:shadow-[0_10px_44px_-6px_color-mix(in_oklch,var(--safe)_70%,transparent)]"
              >
                {/* green blends in from the right on hover */}
                <span
                  aria-hidden
                  className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,var(--honey)_0%,color-mix(in_oklch,var(--honey)_45%,var(--safe))_45%,var(--safe)_100%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100"
                />
                <Zap
                  className="size-5 fill-current transition-transform duration-500 group-hover:rotate-12"
                  aria-hidden
                />{" "}
                Start swiping
              </Link>
              <SectionLink
                to="how-it-works"
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold ring-1 ring-white/10"
              >
                <span className="bg-danger size-2 animate-pulse rounded-full" aria-hidden /> Watch how it
                works
              </SectionLink>
            </div>
            <p className="text-muted-foreground mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold tracking-wide uppercase">
              <span className="text-foreground/60">Powered by</span>
              <span className="text-foreground">CoinGecko API</span>
              <span aria-hidden>·</span>
              <span className="text-foreground">Solana</span>
              <span aria-hidden>·</span>
              <span className="text-foreground">Jupiter</span>
            </p>
            <ul
              className="text-muted-foreground mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm"
              aria-label="Highlights"
            >
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="text-safe size-4" aria-hidden /> Risky tokens hidden by default
              </li>
              <li className="flex items-center gap-1.5">
                <Zap className="text-honey size-4" aria-hidden /> $1 buys via Jupiter
              </li>
              <li className="flex items-center gap-1.5">
                <Link2 className="text-sol-teal size-4" aria-hidden /> Every card is a Solana Blink
              </li>
            </ul>
          </div>

          {/* Phone with the live card */}
          <div className="relative mx-auto w-full max-w-[360px]">
            <div
              aria-hidden
              className="bg-honey/20 absolute inset-x-6 top-10 bottom-0 -z-10 rounded-[56px] blur-3xl"
            />
            <div className="relative overflow-hidden rounded-[48px] bg-[#0b0b0f] p-3 shadow-2xl ring-1 ring-white/10">
              <div className="text-honey mx-auto mb-2 flex h-6 w-28 items-center justify-center gap-1.5 rounded-full bg-black text-[10px] font-black tracking-widest ring-1 ring-white/[0.06]">
                <span className="bg-honey size-1.5 animate-pulse rounded-full" aria-hidden /> LIVE
              </div>
              {/* The card leans left, then right, in step with the NOPE / SNIPE stickers. */}
              <div className="ts-sway">
                <LivePreview />
              </div>
            </div>
            <CoinGeckoAttribution className="mt-3 flex justify-center" />
            <span
              aria-hidden
              className="ts-sticker-nope bg-danger/15 text-danger ring-danger/50 absolute top-0 -left-5 -rotate-12 rounded-xl px-3 py-1.5 text-sm font-black tracking-widest ring-2 backdrop-blur max-sm:left-0"
            >
              NOPE
            </span>
            <span
              aria-hidden
              className="ts-sticker-snipe bg-honey/15 text-honey ring-honey/60 absolute top-0 -right-5 rotate-12 rounded-xl px-3 py-1.5 text-sm font-black tracking-widest ring-2 backdrop-blur max-sm:right-0"
            >
              SNIPE
            </span>
          </div>
        </section>

        <Broadcast />

        <Billboard />
        <WatchlistExplainer />

        {/* Closing CTA */}
        <section className="mx-auto w-full max-w-6xl px-5 pt-6 pb-16">
          <div className="from-honey/20 via-card to-card ring-honey/25 relative overflow-hidden rounded-[36px] bg-gradient-to-br p-8 ring-1 sm:p-12">
            <CometMark
              animated
              className="pointer-events-none absolute -right-6 -bottom-8 w-64 opacity-30 sm:w-96"
            />
            <h2 className="relative max-w-lg text-3xl font-black tracking-tight sm:text-5xl">
              Your next favourite token is one swipe away.
            </h2>
            <p className="text-muted-foreground relative mt-3 max-w-md">
              No sign-up. Connect a Solana wallet only when you want to buy.
            </p>
            <Link
              href="/swipe"
              className="bg-foreground text-background relative mt-7 inline-flex items-center gap-2 rounded-full px-6 py-3 font-bold hover:opacity-90"
            >
              Open Tailswipe <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <OceanFooter />
    </div>
  );
}
