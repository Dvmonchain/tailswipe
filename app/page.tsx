import { ArrowRight, Hand, ShieldCheck, Wallet } from "lucide-react";
import Link from "next/link";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { LivePreview } from "@/components/landing/LivePreview";
import { Logo } from "@/components/Logo";

const STEPS = [
  {
    Icon: ShieldCheck,
    title: "Read the card",
    body: "Every token gets a transparent safety badge built from CoinGecko onchain data and a 15-second plain-English summary.",
  },
  {
    Icon: Hand,
    title: "Skip or buy $1",
    body: "Swipe left to skip. Swipe right to buy a tiny amount through Jupiter. You always confirm in your wallet.",
  },
  {
    Icon: Wallet,
    title: "Track your snipes",
    body: "Every buy lands in My Snipes with live profit and loss in your own currency: naira, shillings, cedis, rand and more.",
  },
] as const;

export default function Landing() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4">
        <Logo />
        <nav className="flex items-center gap-5 text-sm">
          <Link href="/how-it-works" className="text-muted-foreground hover:text-foreground">
            How it works
          </Link>
          <Link
            href="/swipe"
            className="rounded-full bg-foreground px-4 py-2 font-medium text-background hover:opacity-90"
          >
            Open app
          </Link>
        </nav>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 py-8 md:grid-cols-[1.1fr_1fr] md:py-16">
        <section>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
            <span className="size-1.5 rounded-full bg-safe" aria-hidden /> Live Solana long-tail tokens
          </p>
          <h1 className="text-5xl leading-[1.02] font-semibold tracking-tight text-balance sm:text-6xl">
            Swipe the long tail.{" "}
            <span className="bg-gradient-to-r from-sol-purple to-sol-teal bg-clip-text text-transparent">
              Skip the rugs.
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-pretty text-muted-foreground">
            Discover trending Solana tokens one card at a time. Every card shows a safety score you can actually
            read, prices in your own currency, and a one-swipe $1 buy. Risky tokens are hidden by default.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/swipe"
              className="inline-flex items-center gap-2 rounded-full bg-safe px-6 py-3 text-base font-semibold text-safe-foreground shadow-lg shadow-safe/20 hover:brightness-110"
            >
              Start swiping <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link href="/how-it-works" className="rounded-full px-4 py-3 text-sm font-medium text-muted-foreground hover:text-foreground">
              How the safety score works
            </Link>
          </div>

          <ol className="mt-12 grid gap-5 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-border bg-card/60 p-4">
                <div className="mb-3 flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-muted font-mono text-xs">{i + 1}</span>
                  <s.Icon className="size-4 text-safe" aria-hidden />
                </div>
                <h2 className="font-semibold">{s.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-label="Live preview">
          <LivePreview />
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 border-t border-border px-5 py-5 text-xs text-muted-foreground sm:flex-row">
        <p>Built in Lagos for everyone. Not financial advice. Long-tail tokens are high risk.</p>
        <CoinGeckoAttribution />
      </footer>
    </div>
  );
}
