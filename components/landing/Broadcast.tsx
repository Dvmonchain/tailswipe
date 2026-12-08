"use client";

import {
  AnimatePresence,
  MotionConfig,
  m,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { ArrowRight, BadgeCheck, Check, ShieldAlert, TriangleAlert, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { TaliaAnchor, TaliaAvatar } from "@/components/landing/Talia";
import { useAnchorVoice } from "@/lib/client/useAnchorVoice";
import { SAFETY_CONFIG } from "@/lib/safety/config";
import { FACTOR_COPY, FLAGS } from "@/lib/safety/copy";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Script: six segments of "TSN · Tailswipe Swipe News"                */
/* ------------------------------------------------------------------ */

type Tone = "safe" | "warn";
type SceneId = "feed" | "desk" | "flags" | "read" | "snipe" | "blink";

interface Segment {
  scene: SceneId;
  kicker: string;
  headline: string;
  body: string;
  anchor: string;
  shield: { score: number; tone: Tone; label: string };
  ticker: [text: string, tone: Tone][];
}

const pct = (w: number) => `${Math.round(w * 100)}%`;
const W = SAFETY_CONFIG.weights;

const SEGMENTS: Segment[] = [
  {
    scene: "feed",
    kicker: "Breaking",
    headline: "Fresh Solana pools land on your phone",
    body: "Every minute Tailswipe pulls trending and brand-new Solana pools from GeckoTerminal through the CoinGecko API, and turns each one into a card you can swipe. No sign-up, no charts to decode.",
    anchor: "Good evening, swipers! Fresh pools just dropped. Let's see what's hot.",
    shield: { score: 12, tone: "warn", label: "Scanning" },
    ticker: [
      ["Trending pools: live", "safe"],
      ["New pools: live", "safe"],
      ["Prices in your currency", "safe"],
    ],
  },
  {
    scene: "desk",
    kicker: "Safety desk",
    headline: "Every token gets a Shield Score out of 100",
    body: `Six checks, all from CoinGecko onchain data: ${FACTOR_COPY.gtScore[0]} (${pct(W.gtScore)}), ${FACTOR_COPY.liquidity[0].toLowerCase()} (${pct(W.liquidity)}), ${FACTOR_COPY.age[0].toLowerCase()} (${pct(W.age)}), ${FACTOR_COPY.holders[0].toLowerCase()} (${pct(W.holders)}), ${FACTOR_COPY.txHealth[0].toLowerCase()} (${pct(W.txHealth)}) and ${FACTOR_COPY.volatility[0].toLowerCase()} (${pct(W.volatility)}). ${SAFETY_CONFIG.levels.green}+ is green, ${SAFETY_CONFIG.levels.yellow}+ is yellow.`,
    anchor: "Our safety desk checks six things before you can even blink. I blinked. They were done.",
    shield: { score: 48, tone: "warn", label: "Caution" },
    ticker: [
      [`GT score ${pct(W.gtScore)}`, "warn"],
      [`Liquidity ${pct(W.liquidity)}`, "safe"],
      [`Pool age ${pct(W.age)}`, "warn"],
      [`Holder spread ${pct(W.holders)}`, "safe"],
    ],
  },
  {
    scene: "flags",
    kicker: "Red flag alert",
    headline: "Rug signals get an instant red card",
    body: `Honeypots, freeze authority, unlimited minting, liquidity under $${SAFETY_CONFIG.hard.minLiquidityUsd / 1000}K, or lots of buys with zero sells. Any one of these caps the score at ${SAFETY_CONFIG.hardFlagScoreCap} and the token is hidden by default.`,
    anchor: "Honeypot? Freeze authority? Red card. Hidden. You'll never even see it.",
    shield: { score: 63, tone: "warn", label: "Caution" },
    ticker: [
      ["Honeypot check passed", "safe"],
      ["Freeze authority: none", "safe"],
      ["Mint authority: unknown", "warn"],
    ],
  },
  {
    scene: "read",
    kicker: "Field report",
    headline: "The whole story in a 15-second read",
    body: "Each card has one short paragraph written from the live numbers: how old the pool is, how it trades, how many holders, and the main risk. Words light up as you read, so you know when you're done.",
    anchor: "Too busy for charts? I'll give you fifteen seconds. Tops. Starting... now.",
    shield: { score: 74, tone: "safe", label: "Safer" },
    ticker: [
      ["Trading health: balanced", "safe"],
      ["Volatility: high today", "warn"],
    ],
  },
  {
    scene: "snipe",
    kicker: "Markets",
    headline: "Swipe right to snipe $1",
    body: "Like it? Swipe right for a real $1 buy on Solana through Jupiter. You always confirm in your own wallet. Buys are capped at $100, risky tokens need an extra tap, and if you're short on SOL we tell you before anything happens.",
    anchor: "Like what you see? Swipe right. One dollar. Your wallet, your call.",
    shield: { score: 82, tone: "safe", label: "Safer" },
    ticker: [
      ["You confirm every buy", "safe"],
      ["$100 cap", "safe"],
      ["SOL balance checked", "safe"],
    ],
  },
  {
    scene: "blink",
    kicker: "Going viral",
    headline: "Every card is a Solana Blink",
    body: "Swipe up on any card and tap Share. You get a Blink link: friends open it, connect their own wallet and buy $1, $5 or $10, with the same safety rules. In Blink-ready apps the buy buttons appear right inside the post. Red tokens can't be shared as Blinks.",
    anchor:
      "And that's the news! Swipe up, tap Share, and your friends get a Blink link to buy with their own wallet. Good night!",
    shield: { score: 88, tone: "safe", label: "Safer" },
    ticker: [
      ["Blinks: Solana Actions", "safe"],
      ["Red tokens never shared", "safe"],
    ],
  },
];

const TONE_TEXT: Record<Tone, string> = { safe: "text-safe", warn: "text-warn" };

/* ------------------------------------------------------------------ */

const subscribeClock = (cb: () => void) => {
  const id = setInterval(cb, 10_000);
  return () => clearInterval(id);
};
const clockNow = () =>
  new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });

/** Recorded studio clips of Talia's six lines (public/voice/talia-1.m4a … talia-6.m4a), if added. */
const clipFor = (i: number) => `/voice/talia-${i + 1}.m4a`;

/** What Talia reads out: only her own line (the quote in her post), not the article text. */
export function spokenScript(seg: Segment) {
  return seg.anchor.replace(/CoinGecko/g, "Coin Gecko").replace(/\bSOL\b/g, "sol");
}

/** "How it works" told as a live news broadcast, driven by scroll. */
export function Broadcast() {
  const [active, setActive] = useState(0);
  const stepsRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const seg = SEGMENTS[active]!;

  // Talia reads each segment aloud once the visitor turns sound on (browsers need that tap).
  const { supported, on, setOn, speaking, say, stop } = useAnchorVoice({ probe: clipFor(0) });
  const soundOn = useRef(false);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)));
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!soundOn.current) return;
    if (inView) say(spokenScript(SEGMENTS[active]!), clipFor(active));
    else stop();
  }, [active, inView, say, stop]);
  const toggleSound = () => {
    if (soundOn.current) {
      soundOn.current = false;
      setOn(false);
      stop();
    } else {
      soundOn.current = true;
      setOn(true);
      say(spokenScript(SEGMENTS[active]!), clipFor(active)); // inside the tap, so every browser allows it
    }
  };

  // The segment crossing the reading line becomes the one on air.
  useEffect(() => {
    const root = stepsRef.current;
    if (!root) return;
    const els = [...root.querySelectorAll<HTMLElement>("[data-seg]")];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.seg));
      },
      { rootMargin: "-58% 0px -41% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const { scrollYProgress } = useScroll({ target: stepsRef, offset: ["start 0.6", "end 0.6"] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });

  const jump = (i: number) =>
    stepsRef.current?.querySelector(`[data-seg="${i}"]`)?.scrollIntoView({ block: "center" });

  return (
    <MotionConfig reducedMotion="user">
      <section
        ref={sectionRef}
        id="how-it-works"
        aria-labelledby="how-it-works-title"
        className="mx-auto w-full max-w-6xl scroll-mt-4 px-5 py-14 outline-none"
      >
        <p className="text-honey mb-3 flex items-center gap-2 text-xs font-bold tracking-[0.18em] uppercase">
          <span className="bg-honey size-2 rounded-full" aria-hidden />
          <span className="text-muted-foreground font-mono tracking-normal">Chapter 01</span>
          <span aria-hidden className="text-muted-foreground/60">
            ·
          </span>
          Memecoins
        </p>
        <p className="bg-danger/15 text-danger ring-danger/30 mb-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-black tracking-widest uppercase ring-1">
          <span className="bg-danger size-1.5 animate-pulse rounded-full" aria-hidden /> On air
        </p>
        <h2 id="how-it-works-title" className="text-3xl font-black tracking-tight sm:text-5xl">
          How it works, <span className="ts-honey-text">live from the newsroom.</span>
        </h2>
        <p className="text-muted-foreground mt-3 max-w-2xl">
          Scroll to watch tonight&apos;s six-part special. Our anchor, Talia the gecko, explains everything in
          under a minute. {supported && "Tap the sound button on the TV to hear her."}
        </p>

        <div className="mt-8 lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-12">
          {/* The TV: pinned while the story scrolls */}
          <div className="bg-background sticky top-0 z-20 -mx-5 px-5 pt-2 pb-3 backdrop-blur-md lg:top-20 lg:mx-0 lg:self-start lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <div className="relative flex flex-col sm:block">
              <Tv seg={seg} active={active} talking={speaking} />
              {supported && (
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-pressed={on}
                  className={cn(
                    // Phones: its own row above the TV (no room in the top bar). Wider: on the TV.
                    "flex items-center gap-1.5 self-center rounded-full px-3 py-1.5 text-xs font-black tracking-wide whitespace-nowrap shadow-lg transition max-sm:order-first max-sm:mb-3 max-sm:px-4 max-sm:py-2 max-sm:text-sm",
                    "sm:absolute sm:top-2.5 sm:left-1/2 sm:z-40 sm:-translate-x-1/2",
                    "focus-visible:ring-ring focus-visible:ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
                    on
                      ? "ring-honey/60 bg-black/75 text-white ring-1 backdrop-blur hover:bg-black/90"
                      : "bg-honey text-honey-foreground hover:brightness-110",
                  )}
                >
                  {on ? (
                    <>
                      <Volume2 className="text-honey size-4" aria-hidden />
                      <span>
                        Sound on<span className="sr-only">: tap to mute Talia</span>
                      </span>
                      <span className="flex h-3 items-end gap-[2px]" aria-hidden>
                        {[0, 1, 2, 3].map((k) => (
                          <span
                            key={k}
                            className={cn("bg-honey w-[3px] rounded-full", speaking ? "ts-eq" : "h-1")}
                            style={{ animationDelay: `${k * 0.12}s` }}
                          />
                        ))}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="relative flex size-4 items-center justify-center" aria-hidden>
                        <span className="bg-honey-foreground/25 absolute inline-flex size-5 animate-ping rounded-full motion-reduce:hidden" />
                        <VolumeX className="relative size-4" />
                      </span>
                      <span>
                        Tap to hear Talia<span className="sr-only"> read the broadcast</span>
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>
            <ProgressLine progress={progress} active={active} onJump={jump} />
          </div>

          {/* The script: real text for readers and screen readers */}
          <div ref={stepsRef} className="relative">
            {SEGMENTS.map((s, i) => (
              <article
                key={s.scene}
                data-seg={i}
                className={cn(
                  "flex min-h-[62vh] flex-col justify-center border-l-2 py-8 pl-4 transition-colors duration-500 lg:min-h-[78vh] lg:pl-6",
                  i === active ? "border-honey" : "border-white/[0.06]",
                )}
              >
                <p className="text-muted-foreground flex items-center gap-2 font-mono text-xs tracking-widest uppercase">
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 font-sans font-black",
                      i === active ? "bg-honey text-honey-foreground" : "bg-white/10",
                    )}
                  >
                    {s.kicker}
                  </span>
                  Segment {String(i + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">{s.headline}</h3>
                <p className="text-muted-foreground mt-3 text-[17px] leading-relaxed text-pretty">{s.body}</p>
                {/* The anchor's line, posted like a social update */}
                <div className="border-honey/60 mt-4 flex gap-3 rounded-2xl border-l-2 bg-white/[0.025] py-2.5 pr-3 pl-3">
                  <TaliaAvatar className="ring-honey/40 size-10 shrink-0 ring-2" />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-1.5 text-sm leading-tight">
                      <span className="text-foreground font-bold">Talia</span>
                      <BadgeCheck className="fill-honey text-background size-4" aria-hidden />
                      <span className="text-muted-foreground">TSN anchor</span>
                    </p>
                    <p className="text-foreground/85 mt-1 text-sm text-pretty">&ldquo;{s.anchor}&rdquo;</p>
                  </div>
                </div>
              </article>
            ))}
            <div className="flex flex-wrap items-center gap-3 pb-6">
              <Link
                href="/swipe"
                className="bg-honey text-honey-foreground inline-flex items-center gap-2 rounded-full px-6 py-3 font-black hover:brightness-110"
              >
                Try it now <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/how-it-works"
                className="text-muted-foreground hover:text-foreground rounded-full px-4 py-3 text-sm font-semibold ring-1 ring-white/10"
              >
                Full methodology and every threshold
              </Link>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}

/* ------------------------------------------------------------------ */
/* The TV set                                                           */
/* ------------------------------------------------------------------ */

function Tv({ seg, active, talking }: { seg: Segment; active: number; talking: boolean }) {
  const clock = useSyncExternalStore(subscribeClock, clockNow, () => "--:--");
  return (
    <div
      aria-hidden
      className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-[#07070b] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10 sm:aspect-video lg:rounded-[28px]"
    >
      {/* Studio light + scanlines */}
      <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_70%_0%,color-mix(in_oklch,var(--honey)_14%,transparent),transparent_60%)]" />
      <div className="pointer-events-none absolute inset-0 z-30 bg-[repeating-linear-gradient(0deg,rgba(255,255,255,0.025)_0px,rgba(255,255,255,0.025)_1px,transparent_1px,transparent_3px)]" />
      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
        <div className="ts-scan h-1/3 w-full bg-gradient-to-b from-transparent via-white/[0.025] to-transparent" />
      </div>

      {/* Channel bug + clock */}
      <div className="absolute top-2.5 left-3 z-20 flex items-center gap-1.5 sm:top-3 sm:left-4">
        <span className="bg-honey text-honey-foreground rounded-md px-1.5 py-0.5 text-[10px] font-black tracking-wider sm:text-xs">
          TSN
        </span>
        <span className="bg-danger flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-black tracking-wider text-white sm:text-xs">
          <span className="size-1.5 animate-pulse rounded-full bg-white" /> LIVE
        </span>
        <span className="font-mono text-[10px] text-white/60 sm:text-xs">{clock}</span>
      </div>

      <ShieldBox shield={seg.shield} />

      {/* Scene */}
      <div className="absolute top-[62px] right-[20%] bottom-[62px] left-3 sm:top-14 sm:right-[33%] sm:bottom-[76px] sm:left-5">
        <AnimatePresence mode="wait">
          <m.div
            key={seg.scene}
            className="h-full"
            initial={{ opacity: 0, y: 18, scale: 0.97, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -14, scale: 0.98, filter: "blur(4px)" }}
            transition={{ duration: 0.35, ease: "easeOut" }}
          >
            <Scene id={seg.scene} />
          </m.div>
        </AnimatePresence>
      </div>

      {/* Anchor + speech bubble */}
      <div className="absolute top-[54px] right-2 bottom-[58px] z-20 flex w-[19%] flex-col items-end justify-end gap-1 sm:top-[72px] sm:right-4 sm:bottom-[70px] sm:w-[30%]">
        <AnimatePresence mode="wait">
          <m.p
            key={active}
            initial={{ opacity: 0, scale: 0.85, x: -6 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 380, damping: 26 }}
            className="origin-bottom-right rounded-2xl rounded-br-sm bg-white px-2 py-1.5 text-[9px] leading-snug font-semibold text-black shadow-lg max-sm:hidden sm:px-2.5 sm:text-[12px] lg:text-[13px]"
          >
            {seg.anchor}
          </m.p>
        </AnimatePresence>
        <TaliaAnchor
          talkKey={active}
          talking={talking}
          className="ts-float w-14 shrink-0 drop-shadow-[0_6px_16px_rgba(0,0,0,0.6)] sm:w-20"
        />
      </div>

      <LowerThird seg={seg} />
      <TickerCrawl active={active} />
    </div>
  );
}

/** Shield indicator: fills and recolours as the story moves from "scanning" to "safer". */
function ShieldBox({ shield }: { shield: Segment["shield"] }) {
  const score = useSpring(shield.score, { stiffness: 70, damping: 18 });
  useEffect(() => score.set(shield.score), [score, shield.score]);
  const shown = useTransform(score, (v) => Math.round(v));
  const fillY = useTransform(score, (v) => 24 - (v / 100) * 24);
  const fillH = useTransform(score, (v) => (v / 100) * 24);
  const color = shield.tone === "safe" ? "var(--safe)" : "var(--warn)";
  return (
    <div
      className="absolute top-2 right-2 z-20 flex items-center gap-2 rounded-xl bg-black/70 py-1 pr-2.5 pl-1.5 ring-1 backdrop-blur transition-[box-shadow,--tw-ring-color] duration-500 sm:top-3 sm:right-3 sm:py-1.5"
      style={{ ["--tw-ring-color" as string]: color, boxShadow: `0 0 24px -6px ${color}` }}
    >
      <svg viewBox="0 0 24 24" className="size-7 sm:size-9">
        <defs>
          <clipPath id="tsn-shield">
            <path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5l-8-3Z" />
          </clipPath>
        </defs>
        <path d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5l-8-3Z" fill="rgba(255,255,255,0.08)" />
        <g clipPath="url(#tsn-shield)">
          <m.rect
            x="0"
            width="24"
            style={{ y: fillY, height: fillH, fill: color }}
            className="transition-[fill] duration-500"
          />
        </g>
        <path
          d="M12 2 4 5v6c0 5 3.4 9.3 8 11 4.6-1.7 8-6 8-11V5l-8-3Z"
          fill="none"
          stroke={color}
          strokeWidth="1.5"
          className="transition-[stroke] duration-500"
        />
        {shield.tone === "safe" ? (
          <path
            d="m8.5 12 2.4 2.4 4.6-4.8"
            fill="none"
            stroke="#0b0b0f"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path d="M12 8v4.5M12 15.6v.1" fill="none" stroke="#0b0b0f" strokeWidth="2" strokeLinecap="round" />
        )}
      </svg>
      <div className="leading-none">
        <div className="text-[8px] font-bold tracking-widest text-white/60 uppercase sm:text-[10px]">
          Shield
        </div>
        <div className="font-mono text-base font-black text-white tabular-nums sm:text-xl">
          <m.span>{shown}</m.span>
          <span className="text-[10px] text-white/50 sm:text-xs">/100</span>
        </div>
        <div
          className={cn(
            "text-[9px] font-black tracking-wider uppercase transition-colors duration-500 sm:text-[11px]",
            TONE_TEXT[shield.tone],
          )}
        >
          {shield.label}
        </div>
      </div>
    </div>
  );
}

function LowerThird({ seg }: { seg: Segment }) {
  return (
    <div className="absolute inset-x-0 bottom-[26px] z-20 h-8 sm:bottom-[30px] sm:h-10">
      <AnimatePresence mode="wait">
        <m.div
          key={seg.headline}
          className="flex h-full items-stretch"
          initial={{ x: "-100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%", opacity: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
        >
          <span className="bg-danger flex items-center px-2 text-[10px] font-black tracking-widest text-white uppercase sm:px-3 sm:text-xs">
            {seg.kicker}
          </span>
          <span className="flex min-w-0 flex-1 items-center bg-white px-2 text-[12px] font-black tracking-tight text-black sm:px-3 sm:text-[17px]">
            <span className="truncate">{seg.headline}</span>
          </span>
        </m.div>
      </AnimatePresence>
    </div>
  );
}

/** The crawl: every safety check aired so far lights up green or yellow; the rest wait in grey. */
function TickerCrawl({ active }: { active: number }) {
  const items = SEGMENTS.flatMap((s, i) => s.ticker.map(([text, tone]) => ({ text, tone, on: i <= active })));
  const row = (dup: boolean) =>
    items.map((it, i) => (
      <span key={`${dup}-${i}`} className="flex shrink-0 items-center gap-1.5 px-3">
        {it.on ? (
          it.tone === "safe" ? (
            <Check className="text-safe size-3 sm:size-3.5" strokeWidth={3} />
          ) : (
            <TriangleAlert className="text-warn size-3 sm:size-3.5" strokeWidth={2.5} />
          )
        ) : (
          <span className="size-1.5 rounded-full bg-white/25" />
        )}
        <span className={cn("transition-colors duration-700", it.on ? TONE_TEXT[it.tone] : "text-white/30")}>
          {it.text}
        </span>
      </span>
    ));
  return (
    <div className="absolute inset-x-0 bottom-0 z-20 flex h-[26px] items-center overflow-hidden bg-black text-[10px] font-bold tracking-wide uppercase sm:h-[30px] sm:text-xs">
      <span className="bg-honey text-honey-foreground z-10 flex h-full shrink-0 items-center px-2 text-[10px] font-black sm:text-xs">
        Safety wire
      </span>
      <div className="ts-marquee flex w-max" style={{ ["--ts-marquee-duration" as string]: "38s" }}>
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}

/** Scroll "ticker line" under the TV: yellow at the start, green by the end, with jump dots. */
function ProgressLine({
  progress,
  active,
  onJump,
}: {
  progress: ReturnType<typeof useSpring>;
  active: number;
  onJump: (i: number) => void;
}) {
  const [pctDone, setPctDone] = useState(0);
  useMotionValueEvent(progress, "change", (v) => setPctDone(Math.round(Math.min(1, Math.max(0, v)) * 100)));
  return (
    <div className="mt-3">
      <div className="relative h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
        <m.div
          className="from-warn via-warn to-safe absolute inset-0 origin-left rounded-full bg-gradient-to-r"
          style={{ scaleX: progress }}
        />
      </div>
      <nav aria-label="Broadcast segments" className="mt-2 flex items-center justify-between gap-1">
        {SEGMENTS.map((s, i) => (
          <button
            key={s.scene}
            type="button"
            onClick={() => onJump(i)}
            aria-label={`${s.kicker}: jump to segment ${i + 1}, ${s.headline}`}
            aria-current={i === active ? "step" : undefined}
            className="group flex flex-1 flex-col items-center gap-1 py-1"
          >
            <span
              className={cn(
                "ring-background size-2.5 rounded-full ring-2 transition-all duration-500",
                i <= active ? (s.shield.tone === "safe" ? "bg-safe" : "bg-warn") : "bg-white/20",
                i === active && "scale-150",
              )}
            />
            <span
              className={cn(
                "hidden text-[10px] font-bold tracking-wider uppercase sm:block",
                i === active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {s.kicker}
            </span>
          </button>
        ))}
      </nav>
      <p className="sr-only" aria-live="polite">
        Segment {active + 1} of {SEGMENTS.length}, {pctDone}% through
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Scenes                                                               */
/* ------------------------------------------------------------------ */

function Scene({ id }: { id: SceneId }) {
  switch (id) {
    case "feed":
      return <FeedScene />;
    case "desk":
      return <DeskScene />;
    case "flags":
      return <FlagsScene />;
    case "read":
      return <ReadScene />;
    case "snipe":
      return <SnipeScene />;
    case "blink":
      return <BlinkScene />;
  }
}

const SAMPLE = [
  { sym: "COMET", chg: "+142%", tone: "safe" as Tone, hue: "from-amber-300 to-orange-500" },
  { sym: "HONEY", chg: "+38%", tone: "safe" as Tone, hue: "from-yellow-200 to-amber-500" },
  { sym: "WAVE", chg: "+9%", tone: "warn" as Tone, hue: "from-sky-300 to-indigo-500" },
];

function MiniToken({ sym, chg, tone, hue }: (typeof SAMPLE)[number]) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-white/[0.06] px-2 py-1.5 ring-1 ring-white/10">
      <span
        className={cn(
          "grid size-6 place-items-center rounded-full bg-gradient-to-br text-[9px] font-black text-black sm:size-7",
          hue,
        )}
      >
        {sym[0]}
      </span>
      <span className="text-[11px] font-bold text-white sm:text-sm">${sym}</span>
      <span className={cn("ml-auto size-2 rounded-full", tone === "safe" ? "bg-safe" : "bg-warn")} />
      <span className="text-safe font-mono text-[10px] font-bold sm:text-xs">{chg}</span>
    </div>
  );
}

function FeedScene() {
  const sources = ["trending_pools", "new_pools", "megafilter"];
  return (
    <div className="flex h-full items-center gap-2 sm:gap-4">
      <div className="flex flex-col gap-1.5 sm:gap-2">
        {sources.map((s, i) => (
          <m.span
            key={s}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 + i * 0.12 }}
            className="bg-sol-teal/15 text-sol-teal ring-sol-teal/30 rounded-lg px-1.5 py-1 font-mono text-[9px] ring-1 sm:px-2 sm:text-xs"
          >
            /{s}
          </m.span>
        ))}
        <span className="text-[8px] text-white/50 sm:text-[10px]">via CoinGecko API</span>
      </div>
      {/* data flowing into the phone */}
      <div className="relative h-0.5 flex-1 overflow-hidden rounded bg-white/10">
        {[0, 1, 2].map((i) => (
          <m.span
            key={i}
            className="bg-honey absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full shadow-[0_0_8px_var(--honey)]"
            initial={{ left: "-5%" }}
            animate={{ left: "105%" }}
            transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.45, ease: "linear" }}
          />
        ))}
      </div>
      <div className="flex w-[42%] max-w-[220px] flex-col gap-1.5 rounded-2xl bg-black/50 p-1.5 ring-1 ring-white/15 sm:gap-2 sm:p-2">
        {SAMPLE.map((t, i) => (
          <m.div
            key={t.sym}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 + i * 0.18, type: "spring", stiffness: 300, damping: 22 }}
          >
            <MiniToken {...t} />
          </m.div>
        ))}
      </div>
    </div>
  );
}

function DeskScene() {
  const rows = (Object.keys(W) as (keyof typeof W)[]).map((k) => ({ label: FACTOR_COPY[k][0], w: W[k] }));
  const max = Math.max(...rows.map((r) => r.w));
  return (
    <div className="grid h-full content-center gap-1 sm:gap-1.5">
      {rows.map((r, i) => (
        <div key={r.label} className="grid grid-cols-[minmax(0,40%)_1fr_auto] items-center gap-2">
          <span className="truncate text-[9px] font-semibold text-white/80 sm:text-xs">{r.label}</span>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10 sm:h-2">
            <m.div
              className={cn("h-full rounded-full", i % 2 ? "bg-safe" : "bg-warn")}
              initial={{ width: 0 }}
              animate={{ width: `${(r.w / max) * 100}%` }}
              transition={{ delay: 0.15 + i * 0.1, duration: 0.6, ease: "easeOut" }}
            />
          </div>
          <span className="font-mono text-[9px] text-white/70 sm:text-xs">{pct(r.w)}</span>
        </div>
      ))}
    </div>
  );
}

function FlagsScene() {
  return (
    <div className="relative grid h-full grid-cols-1 content-center gap-1 sm:grid-cols-2 sm:gap-1.5">
      {FLAGS.map(([name], i) => (
        <m.div
          key={name}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: i * 0.1 }}
          className="relative flex items-center gap-1.5 overflow-hidden rounded-lg bg-white/[0.05] px-2 py-1 ring-1 ring-white/10"
        >
          <ShieldAlert className="text-danger size-3 shrink-0 sm:size-4" />
          <span className="truncate text-[9px] font-semibold text-white/85 sm:text-xs">{name}</span>
          <m.span
            className="bg-danger ml-auto rounded px-1 text-[7px] font-black text-white sm:text-[9px]"
            initial={{ opacity: 0, scale: 2.2, rotate: -12 }}
            animate={{ opacity: 1, scale: 1, rotate: -6 }}
            transition={{ delay: 0.6 + i * 0.22, type: "spring", stiffness: 500, damping: 18 }}
          >
            CAUGHT
          </m.span>
        </m.div>
      ))}
      <m.span
        className="border-danger text-danger absolute top-1/2 left-[38%] -translate-x-1/2 -translate-y-1/2 rounded-xl border-4 px-3 py-1 text-xl font-black tracking-widest sm:text-4xl"
        initial={{ opacity: 0, scale: 3, rotate: -20 }}
        animate={{ opacity: 0.92, scale: 1, rotate: -12 }}
        transition={{ delay: 1.9, type: "spring", stiffness: 420, damping: 16 }}
      >
        HIDDEN
      </m.span>
    </div>
  );
}

const READ_SAMPLE =
  "COMET launched 2 days ago on Raydium. Steady trading: $1.2M in 24h against $310K of liquidity. 4.1K holders. Main risk: it's still young.";

function ReadScene() {
  const words = READ_SAMPLE.split(" ");
  return (
    <div className="flex h-full items-center">
      <div className="w-full rounded-2xl bg-white/[0.05] p-2.5 ring-1 ring-white/10 sm:p-4">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-honey text-[9px] font-black tracking-widest uppercase sm:text-xs">
            15-second read
          </span>
          <span className="relative h-1 w-14 overflow-hidden rounded-full bg-white/10 sm:w-20">
            <span
              className="ts-progress bg-honey absolute inset-0 rounded-full"
              style={{ ["--ts-progress-duration" as string]: "6s" }}
            />
          </span>
        </div>
        <p className="text-[11px] leading-snug text-white sm:text-[15px]">
          {words.map((w, i) => (
            <span key={i} className="ts-word" style={{ animationDelay: `${i * 220}ms` }}>
              {w}{" "}
            </span>
          ))}
        </p>
        <p className="mt-1 text-[8px] text-white/40 sm:text-[10px]">Example card</p>
      </div>
    </div>
  );
}

function SnipeScene() {
  return (
    <div className="relative flex h-full items-center justify-center">
      <m.div
        className="relative w-[48%] max-w-[230px] rounded-2xl bg-gradient-to-b from-white/10 to-white/[0.03] p-2 ring-1 ring-white/15 sm:p-3"
        animate={{ x: [0, 0, 160], rotate: [0, 0, 14], opacity: [1, 1, 0] }}
        transition={{
          duration: 2.6,
          times: [0, 0.55, 1],
          repeat: Infinity,
          repeatDelay: 0.6,
          ease: "easeIn",
        }}
      >
        <MiniToken {...SAMPLE[0]!} />
        <div className="mt-1.5 h-6 rounded-lg bg-[linear-gradient(180deg,color-mix(in_oklch,var(--safe)_30%,transparent),transparent)] sm:h-10" />
        <m.span
          className="border-honey text-honey absolute top-2 left-2 rounded-md border-2 px-1.5 text-[10px] font-black tracking-widest sm:text-sm"
          animate={{ opacity: [0, 0, 1, 1], scale: [1.6, 1.6, 1, 1], rotate: -12 }}
          transition={{ duration: 2.6, times: [0, 0.35, 0.5, 1], repeat: Infinity, repeatDelay: 0.6 }}
        >
          SNIPE
        </m.span>
      </m.div>
      <m.div
        className="bg-safe absolute right-0 bottom-0 flex items-center gap-1.5 rounded-xl px-2 py-1 text-[9px] font-bold text-black shadow-lg sm:text-xs"
        animate={{ opacity: [0, 0, 1, 1, 0], y: [8, 8, 0, 0, -4] }}
        transition={{ duration: 3.2, times: [0, 0.6, 0.7, 0.95, 1], repeat: Infinity }}
      >
        <Check className="size-3" strokeWidth={3} /> Confirmed in wallet · $1.00
      </m.div>
    </div>
  );
}

function BlinkScene() {
  return (
    <div className="flex h-full items-center">
      <m.div
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 240, damping: 22 }}
        className="w-full max-w-[360px] rounded-2xl bg-white p-2 text-black shadow-xl sm:p-3"
      >
        <div className="flex items-center gap-1.5">
          <span className="from-honey to-honey-deep size-5 rounded-full bg-gradient-to-br sm:size-7" />
          <span className="text-[10px] font-bold sm:text-sm">you</span>
          <span className="text-[9px] text-black/50 sm:text-xs">· just now</span>
        </div>
        <p className="mt-1 text-[10px] sm:text-sm">found this on tailswipe, shield score 88 👀</p>
        <div className="mt-1.5 rounded-xl bg-[#0f0f14] p-1.5 sm:p-2">
          <MiniToken {...SAMPLE[1]!} />
          <div className="mt-1.5 grid grid-cols-3 gap-1">
            {["$1", "$5", "$10"].map((a, i) => (
              <m.span
                key={a}
                className="bg-honey text-honey-foreground rounded-lg py-0.5 text-center text-[9px] font-black sm:py-1 sm:text-xs"
                animate={{ scale: [1, 1.12, 1] }}
                transition={{ duration: 0.5, delay: 0.6 + i * 0.35, repeat: Infinity, repeatDelay: 1.6 }}
              >
                Buy {a}
              </m.span>
            ))}
          </div>
        </div>
      </m.div>
    </div>
  );
}
