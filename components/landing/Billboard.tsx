"use client";

import { Code2, Coins, Flame, Link2, ShieldCheck, Sparkles, Star } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { CometMark } from "@/components/brand/CometMark";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Content                                                              */
/* ------------------------------------------------------------------ */

type DemoId = "shield" | "read" | "blink" | "currency" | "streak" | "api";

const FEATURES: { Icon: typeof ShieldCheck; title: string; body: string; demo: DemoId }[] = [
  {
    Icon: ShieldCheck,
    title: "A safety score you can read",
    body: "Green, yellow or red from mint authority, liquidity, holder spread, pool age and GeckoTerminal trust data. Every point is explained.",
    demo: "shield",
  },
  {
    Icon: Sparkles,
    title: "15-second read",
    body: "Live pool data turned into one short paragraph: what it is, how it trades, the main risk. Words light up as you read.",
    demo: "read",
  },
  {
    Icon: Link2,
    title: "Every card is a Blink",
    body: "Share any token as a Solana Action. On Blink-ready feeds, friends buy $1, $5 or $10 right from the post.",
    demo: "blink",
  },
  {
    Icon: Coins,
    title: "Your money, your currency",
    body: "Naira, shillings, cedis, rand, rupees and 10 more. Tiny prices shown cleanly: $0.0₄123, not 0.0000123.",
    demo: "currency",
  },
  {
    Icon: Flame,
    title: "Watchlist and streaks",
    body: "Star tokens to track without buying. Keep your daily streak and count the rugs you dodged.",
    demo: "streak",
  },
  {
    Icon: Code2,
    title: "Show the API",
    body: "One toggle labels every section with the exact CoinGecko endpoint behind it. Nothing is a black box.",
    demo: "api",
  },
];

/* ------------------------------------------------------------------ */
/* City at blue hour (deterministic, so server and browser draw the same) */
/* ------------------------------------------------------------------ */

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Tower {
  x: number;
  w: number;
  h: number;
  setback: boolean;
  mast: boolean;
}
function towers(seed: number, minH: number, maxH: number, gap: number): Tower[] {
  const r = rng(seed);
  const out: Tower[] = [];
  for (let x = -30; x < 1470;) {
    const w = Math.round(70 + r() * 110);
    out.push({ x, w, h: Math.round(minH + r() * (maxH - minH)), setback: r() > 0.55, mast: r() > 0.7 });
    x += w + Math.round(r() * gap);
  }
  return out;
}
const H = 1700; // viewBox height; the ground line is the bottom edge
const FAR = towers(7, 950, 1520, 6);
const NEAR = towers(21, 620, 1220, 18);
// Two named towers carry the neighbouring ad screens.
const AD_TOWERS: (Tower & { ad: { x: number; y: number; w: number; h: number; a: string; b: string } })[] = [
  {
    x: 30,
    w: 210,
    h: 1300,
    setback: true,
    mast: true,
    ad: { x: 52, y: 880, w: 166, h: 200, a: "SWIPE", b: "$1" },
  },
  {
    x: 1210,
    w: 220,
    h: 1380,
    setback: true,
    mast: false,
    ad: { x: 1232, y: 820, w: 176, h: 220, a: "LONG TAIL", b: "SKIP RUGS" },
  },
];
const TWINKLES = (() => {
  const r = rng(99);
  return Array.from({ length: 60 }, () => {
    const t = NEAR[Math.floor(r() * NEAR.length)]!;
    const col = Math.floor(r() * Math.max(1, Math.floor((t.w - 8) / 16)));
    const row = Math.floor(r() * Math.max(1, Math.floor((t.h - 30) / 22)));
    return {
      x: t.x + 4 + col * 16,
      y: H - t.h + 12 + row * 22,
      d: (3 + r() * 6).toFixed(1),
      delay: (r() * 6).toFixed(1),
      warm: r() > 0.3,
    };
  });
})();
const STARS = (() => {
  const r = rng(5);
  return Array.from({ length: 26 }, () => ({
    x: (r() * 100).toFixed(1),
    y: (r() * 22).toFixed(1),
    o: (0.15 + r() * 0.4).toFixed(2),
  }));
})();
// Lit offices on the main tower, aligned to the 44 × 30 px curtain-wall grid.
const OFFICES = (() => {
  const r = rng(314);
  return Array.from({ length: 34 }, () => ({
    c: Math.floor(r() * 24),
    r: Math.floor(r() * 5),
    warm: r() > 0.25,
  }));
})();

function TowerShape({ t, fill }: { t: Tower; fill: string }) {
  const top = H - t.h;
  return (
    <g>
      <rect x={t.x} y={top} width={t.w} height={t.h} fill={fill} />
      <rect x={t.x} y={top} width={t.w} height={t.h} fill="url(#bb-mullion)" />
      {t.setback && (
        <>
          <rect x={t.x + t.w * 0.15} y={top - 46} width={t.w * 0.7} height={46} fill={fill} />
          <rect x={t.x + t.w * 0.15} y={top - 46} width={t.w * 0.7} height={46} fill="url(#bb-mullion)" />
        </>
      )}
      {t.mast && (
        <rect
          x={t.x + t.w / 2 - 1.5}
          y={top - (t.setback ? 46 : 0) - 70}
          width="3"
          height="70"
          fill="#1b2238"
        />
      )}
      {/* roof edge catching the last light */}
      <rect x={t.x} y={top} width={t.w} height="2" fill="#8fb0e8" opacity="0.25" />
    </g>
  );
}

function City() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {STARS.map((s, i) => (
        <span
          key={i}
          className="absolute size-px rounded-full bg-white"
          style={{ left: `${s.x}%`, top: `${s.y}%`, opacity: Number(s.o) }}
        />
      ))}
      <svg
        viewBox={`0 0 1440 ${H}`}
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-full w-full"
      >
        <defs>
          <linearGradient id="bb-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2c3c68" />
            <stop offset="1" stopColor="#1a2240" />
          </linearGradient>
          <linearGradient id="bb-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#30497c" />
            <stop offset="0.5" stopColor="#1a2a4f" />
            <stop offset="1" stopColor="#0e162c" />
          </linearGradient>
          <linearGradient id="bb-near2" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#16223f" />
            <stop offset="0.6" stopColor="#253a66" />
            <stop offset="1" stopColor="#141d36" />
          </linearGradient>
          <pattern id="bb-mullion" width="16" height="22" patternUnits="userSpaceOnUse">
            <rect width="16" height="22" fill="none" />
            <rect width="16" height="2" fill="#0a1022" opacity="0.85" />
            <rect width="1.5" height="22" fill="#0a1022" opacity="0.7" />
          </pattern>
          <linearGradient id="bb-haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6b4a7a" stopOpacity="0" />
            <stop offset="1" stopColor="#8a5a6a" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="bb-ad-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9945ff" />
            <stop offset="1" stopColor="#14f195" />
          </linearGradient>
          <linearGradient id="bb-ad-b" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#e8871e" />
            <stop offset="1" stopColor="#ffd23f" />
          </linearGradient>
          <filter id="bb-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="22" />
          </filter>
        </defs>

        {FAR.map((t, i) => (
          <g key={`f${i}`} opacity="0.75">
            <TowerShape t={{ ...t, mast: t.mast && i % 2 === 0 }} fill="url(#bb-far)" />
          </g>
        ))}
        <rect x="0" y={H - 420} width="1440" height="420" fill="url(#bb-haze)" />
        {NEAR.map((t, i) => (
          <TowerShape key={`n${i}`} t={t} fill={i % 2 ? "url(#bb-near)" : "url(#bb-near2)"} />
        ))}
        {TWINKLES.map((w, i) => (
          <rect
            key={`w${i}`}
            x={w.x}
            y={w.y}
            width="12"
            height="17"
            fill={w.warm ? "#ffd690" : "#bfe3ff"}
            className="ts-twinkle"
            style={{ ["--ts-tw" as string]: `${w.d}s`, animationDelay: `${w.delay}s` }}
          />
        ))}

        {/* Neighbouring towers with their own ad screens, like a real square */}
        {AD_TOWERS.map((t, i) => (
          <g key={`ad${i}`}>
            <TowerShape t={t} fill="url(#bb-near)" />
            <rect
              x={t.ad.x - 10}
              y={t.ad.y - 10}
              width={t.ad.w + 20}
              height={t.ad.h + 20}
              fill={i ? "#ffb347" : "#7a5cff"}
              opacity="0.45"
              filter="url(#bb-glow)"
            />
            <rect
              x={t.ad.x - 4}
              y={t.ad.y - 4}
              width={t.ad.w + 8}
              height={t.ad.h + 8}
              rx="4"
              fill="#06070c"
            />
            <g>
              <rect
                x={t.ad.x}
                y={t.ad.y}
                width={t.ad.w}
                height={t.ad.h}
                fill={i ? "url(#bb-ad-b)" : "url(#bb-ad-a)"}
              />
              <text
                x={t.ad.x + t.ad.w / 2}
                y={t.ad.y + t.ad.h / 2 + 12}
                textAnchor="middle"
                fontSize={t.ad.a.length > 6 ? 26 : 38}
                fontWeight="900"
                fill="#0b0b10"
                fontFamily="system-ui, sans-serif"
              >
                {t.ad.a}
              </text>
            </g>
            <g className="ts-ad" style={{ animationDelay: i ? "-4.5s" : "0s" }}>
              <rect x={t.ad.x} y={t.ad.y} width={t.ad.w} height={t.ad.h} fill="#0b0c14" />
              <text
                x={t.ad.x + t.ad.w / 2}
                y={t.ad.y + t.ad.h / 2 + 14}
                textAnchor="middle"
                fontSize={t.ad.b.length > 6 ? 26 : 56}
                fontWeight="900"
                fill={i ? "#ffd23f" : "#14f195"}
                fontFamily="system-ui, sans-serif"
              >
                {t.ad.b}
              </text>
            </g>
            <rect
              x={t.ad.x}
              y={t.ad.y}
              width={t.ad.w}
              height={t.ad.h}
              fill="url(#bb-mullion)"
              opacity="0.25"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section                                                              */
/* ------------------------------------------------------------------ */

const CRAWL = [
  "Live trending Solana pools",
  "Data by CoinGecko API",
  "$1 buys via Jupiter",
  "Risky tokens hidden by default",
  "Every card is a Solana Blink",
];

export function Billboard() {
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [inView, setInView] = useState(false);
  const [lit, setLit] = useState(0);
  const [held, setHeld] = useState(false); // a pointer is on a panel: stop the rotation

  // Title underline draws once the section is on screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Like a real ad screen: rotate panels when nobody is pointing at one (wide screens).
  useEffect(() => {
    if (!inView || held) return;
    if (!window.matchMedia("(min-width: 640px)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setLit((n) => (n + 1) % FEATURES.length), 2600);
    return () => clearInterval(id);
  }, [inView, held]);

  // Phones (one column): the panel crossing the middle of the screen lights up.
  useEffect(() => {
    const list = listRef.current;
    if (!list || window.matchMedia("(min-width: 640px)").matches) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setLit(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    list.querySelectorAll("[data-i]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const enter = useCallback((i: number) => {
    setHeld(true);
    setLit(i);
  }, []);
  const leave = useCallback(() => setHeld(false), []);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="features-title"
      className="relative isolate mt-6 overflow-hidden bg-[linear-gradient(180deg,#060a1a_0%,#0c1532_26%,#1b2552_52%,#3b3060_72%,#6a4058_88%,#8a5050_100%)] pt-16"
    >
      <div className="relative z-10 mx-auto w-full max-w-6xl px-5">
        <p className="text-safe flex items-center gap-2 text-xs font-bold tracking-widest uppercase">
          <span className="relative flex size-2.5" aria-hidden>
            <span className="bg-safe absolute inline-flex size-full animate-ping rounded-full opacity-60" />
            <span className="bg-safe relative inline-flex size-2.5 rounded-full" />
          </span>
          Made for first-timers
        </p>
        <h2
          id="features-title"
          className="mt-3 max-w-4xl text-3xl leading-[1.1] font-black tracking-tight text-balance sm:text-5xl"
        >
          <span className="ts-underline" data-on={inView}>
            Built for people new to the long tail.
          </span>
        </h2>
        <p className="mt-4 max-w-xl text-white/75">
          Live on the big screen, in the middle of the city.{" "}
          <span className="max-sm:hidden">Point at a panel to light it up.</span>
          <span className="sm:hidden">Scroll and each panel lights up.</span>
        </p>
      </div>

      {/* The square: city behind, our tower in front, standing on the street */}
      <div className="relative mt-6 pt-8 sm:pt-10">
        <City />

        <div className="relative z-10 mx-auto w-[94%] max-w-[980px]">
          {/* light from the screen spilling onto the neighbours */}
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-x-[18%] top-[12%] bottom-[8%] -z-10 bg-[radial-gradient(closest-side,color-mix(in_oklch,var(--honey)_26%,transparent),transparent)] blur-2xl"
          />
          <Crown />

          {/* Tower body: one glass cylinder, screen wrapped around it */}
          <div className="ts-glass relative overflow-hidden rounded-t-[40px] shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] sm:rounded-t-[80px]">
            {/* upper floors with a few offices still lit */}
            <div aria-hidden className="relative h-[120px] overflow-hidden sm:h-[210px]">
              {OFFICES.map((o, k) => (
                <span
                  key={k}
                  className="absolute"
                  style={{
                    left: o.c * 44 + 2,
                    top: o.r * 30 + 3,
                    width: 42,
                    height: 27,
                    background: o.warm
                      ? "linear-gradient(180deg,rgba(255,214,150,0.38),rgba(255,190,110,0.22))"
                      : "linear-gradient(180deg,rgba(200,230,255,0.2),rgba(160,200,255,0.1))",
                  }}
                />
              ))}
            </div>

            {/* The screen */}
            <div className="relative rounded-[50%/14px] bg-[#04050a] px-2 pt-3 pb-3 shadow-[0_0_0_3px_#0a0c14,0_0_80px_-4px_color-mix(in_oklch,var(--honey)_50%,transparent)] sm:rounded-[50%/26px] sm:px-5 sm:pt-6 sm:pb-6">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[inherit]"
              >
                <div className="ts-led absolute inset-0" />
                <div className="ts-sweep absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-transparent via-white/[0.035] to-transparent" />
              </div>
              <div className="mb-2 flex items-center justify-between px-2 font-mono text-[10px] tracking-widest text-white/60 uppercase sm:mb-3 sm:px-4 sm:text-[11px]">
                <span className="flex items-center gap-1.5">
                  <span className="bg-safe size-1.5 animate-pulse rounded-full" aria-hidden /> Tailswipe · Now
                  showing
                </span>
                <span aria-hidden>
                  {String(lit + 1).padStart(2, "0")} / {String(FEATURES.length).padStart(2, "0")}
                </span>
              </div>
              <ul
                ref={listRef}
                className="grid gap-2 [perspective:1400px] sm:grid-cols-2 sm:gap-3 lg:grid-cols-3"
              >
                {FEATURES.map((f, i) => (
                  <Panel key={f.title} f={f} i={i} lit={lit === i} onEnter={enter} onLeave={leave} />
                ))}
              </ul>
            </div>

            {/* a floor of glass between the screen and the marquee */}
            <div aria-hidden className="h-6 sm:h-10" />

            <Marquee />
            <Lobby />

            {/* the cylinder turning away from the light */}
            <div aria-hidden className="ts-cylinder pointer-events-none absolute inset-0 z-30" />
          </div>
        </div>
      </div>

      <Street />
    </section>
  );
}

function Crown() {
  return (
    <div aria-hidden className="relative mx-auto flex flex-col items-center">
      <span className="ts-beacon bg-danger relative z-10 size-2.5 rounded-full shadow-[0_0_16px_4px_var(--danger)]" />
      <div className="h-16 w-1 bg-[linear-gradient(180deg,#3a4466,#1b2238)] sm:h-24" />
      <div className="ts-glass h-8 w-[18%] rounded-t-[14px] sm:h-10" />
      <div className="ts-glass relative grid h-12 w-[44%] min-w-[150px] place-items-center rounded-t-[28px] sm:h-16 sm:rounded-t-[44px]">
        <div className="flex items-center gap-2 rounded-md bg-[#05060b]/90 px-3 py-1 shadow-[0_0_24px_-2px_color-mix(in_oklch,var(--honey)_55%,transparent)] sm:px-4 sm:py-1.5">
          <CometMark className="h-4 w-auto sm:h-5" />
          <span className="text-honey text-[11px] font-black tracking-[0.25em] sm:text-sm">TAILSWIPE</span>
        </div>
      </div>
      {/* the shaft rising above the screen */}
      <div className="ts-glass relative h-[150px] w-[76%] overflow-hidden rounded-t-[22px] sm:h-[240px] sm:rounded-t-[40px]">
        {OFFICES.slice(0, 12).map((o, k) => (
          <span
            key={k}
            className="absolute"
            style={{
              left: ((o.c * 7) % 18) * 44 + 2,
              top: ((o.r * 3) % 8) * 30 + 3,
              width: 42,
              height: 27,
              background: o.warm ? "rgba(255,205,140,0.3)" : "rgba(190,220,255,0.14)",
            }}
          />
        ))}
        <div className="ts-cylinder absolute inset-0" />
      </div>
    </div>
  );
}

function Marquee() {
  return (
    <div className="ts-led relative z-10 border-y-[3px] border-[#0a0c14] bg-[#03040a] shadow-[0_0_50px_-8px_color-mix(in_oklch,var(--honey)_35%,transparent)]">
      <div className="flex flex-col items-center gap-1.5 py-3 sm:flex-row sm:gap-8 sm:px-12 sm:py-4">
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <CometMark className="h-7 w-auto sm:h-10" />
          <span className="text-2xl font-black tracking-tight text-white sm:text-4xl">Tailswipe</span>
        </div>
        <div
          aria-hidden
          className="w-full overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]"
        >
          <div className="ts-crawl flex w-max gap-8 font-mono text-[11px] font-bold tracking-widest whitespace-nowrap uppercase sm:text-sm">
            {[...CRAWL, ...CRAWL].map((t, k) => (
              <span key={k} className={k % 2 ? "text-honey" : "text-white/80"}>
                {t} <span className="text-white/30">◆</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Lobby() {
  return (
    <div aria-hidden className="relative h-24 bg-[#0a0c15] sm:h-32">
      {/* canopy */}
      <div className="absolute inset-x-[5%] top-2 z-10 h-2.5 rounded-sm bg-[#1d2130] shadow-[0_6px_14px_rgba(0,0,0,0.6)]" />
      {/* storefront glass, warm inside */}
      <div className="absolute inset-x-[4%] top-6 bottom-0 bg-[repeating-linear-gradient(90deg,#0a0c15_0_3px,transparent_3px_64px),radial-gradient(60%_90%_at_50%_100%,rgba(255,206,130,0.55),rgba(255,170,90,0.18)_60%,rgba(40,30,30,0.4))]" />
      {/* doors */}
      <div className="absolute bottom-0 left-1/2 h-[62%] w-24 -translate-x-1/2 border-x-[3px] border-t-[3px] border-[#151826] bg-[linear-gradient(90deg,rgba(255,220,160,0.25),rgba(255,230,190,0.5)_50%,rgba(255,220,160,0.25))] sm:w-32">
        <div className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 bg-[#151826]" />
      </div>
      {/* screen light washing the lobby */}
      <div className="absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-[color-mix(in_oklch,var(--honey)_14%,transparent)] to-transparent" />
    </div>
  );
}

const TRAFFIC = [
  { lane: "top-[30%]", dur: "4.2s", delay: "0s", head: true },
  { lane: "top-[30%]", dur: "5.6s", delay: "-2.1s", head: true },
  { lane: "top-[62%]", dur: "4.8s", delay: "-1s", head: false },
  { lane: "top-[62%]", dur: "6.4s", delay: "-3.7s", head: false },
];

function Street() {
  return (
    <div aria-hidden className="relative z-10">
      {/* sidewalk */}
      <div className="h-4 border-t border-white/10 bg-[linear-gradient(180deg,#2a2c38,#1a1c25)] sm:h-6" />
      {/* road with the screen's reflection and passing light trails */}
      <div className="relative h-16 overflow-hidden bg-[linear-gradient(180deg,#101119,#07070b)] sm:h-24">
        <div className="absolute top-0 left-1/2 h-full w-[70%] -translate-x-1/2 bg-[radial-gradient(50%_70%_at_50%_0%,color-mix(in_oklch,var(--honey)_22%,transparent),transparent)] blur-md" />
        <div className="absolute inset-x-0 top-1/2 h-0.5 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.22)_0_28px,transparent_28px_64px)]" />
        {TRAFFIC.map((t, k) => (
          <div key={k} className={cn("absolute inset-x-0", t.lane)}>
            <div
              className="ts-traffic h-[3px] w-[22%] rounded-full blur-[1px]"
              style={{
                ["--ts-tr" as string]: t.dur,
                animationDelay: t.delay,
                animationDirection: t.head ? "normal" : "reverse",
                background: t.head
                  ? "linear-gradient(90deg,transparent,rgba(255,244,220,0.9))"
                  : "linear-gradient(90deg,rgba(255,70,60,0.9),transparent)",
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* A billboard panel: 3D tilt + cursor spotlight + a live mini demo     */
/* ------------------------------------------------------------------ */

function Panel({
  f,
  i,
  lit,
  onEnter,
  onLeave,
}: {
  f: (typeof FEATURES)[number];
  i: number;
  lit: boolean;
  onEnter: (i: number) => void;
  onLeave: () => void;
}) {
  const ref = useRef<HTMLLIElement>(null);

  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    if (e.pointerType === "mouse" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--rx", `${((0.5 - y) * 10).toFixed(2)}deg`);
      el.style.setProperty("--ry", `${((x - 0.5) * 12).toFixed(2)}deg`);
    }
  };
  const reset = () => {
    const el = ref.current;
    el?.style.setProperty("--rx", "0deg");
    el?.style.setProperty("--ry", "0deg");
    onLeave();
  };

  return (
    <li
      ref={ref}
      data-i={i}
      data-lit={lit}
      onPointerEnter={() => onEnter(i)}
      onPointerDown={() => onEnter(i)}
      onPointerMove={move}
      onPointerLeave={reset}
      className={cn(
        "group/panel relative isolate overflow-hidden rounded-2xl p-5 ring-1 transition-[transform,background-color,box-shadow] duration-300 ease-out sm:p-6",
        "[transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))_translateZ(0)]",
        lit
          ? "ring-honey/60 z-10 [transform:rotateX(var(--rx,0deg))_rotateY(var(--ry,0deg))_translateZ(28px)_scale(1.02)] bg-[#141522] shadow-[0_18px_50px_-12px_color-mix(in_oklch,var(--honey)_45%,transparent)]"
          : "bg-[#0c0d15] ring-white/[0.07]",
      )}
    >
      {/* cursor spotlight */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 -z-10 transition-opacity duration-300",
          "bg-[radial-gradient(420px_circle_at_var(--mx,50%)_var(--my,0%),color-mix(in_oklch,var(--honey)_20%,transparent),transparent_60%)]",
          lit ? "opacity-100" : "opacity-0",
        )}
      />
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "grid size-12 place-items-center rounded-2xl transition-all duration-300",
            lit
              ? "bg-honey text-honey-foreground scale-110 shadow-[0_0_28px_-2px_var(--honey)]"
              : "bg-honey/10 text-honey",
          )}
        >
          <f.Icon className="size-6" aria-hidden />
        </span>
        <Demo id={f.demo} lit={lit} />
      </div>
      <h3 className="mt-4 text-lg font-bold text-white sm:text-xl">{f.title}</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-white/75">{f.body}</p>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Mini demos (decorative; the text says the same thing)                */
/* ------------------------------------------------------------------ */

function Demo({ id, lit }: { id: DemoId; lit: boolean }) {
  const show = cn(
    "transition-all duration-500",
    lit ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
  );
  switch (id) {
    case "shield": {
      const c = 2 * Math.PI * 16;
      return (
        <div aria-hidden className={cn(show, "relative size-14")}>
          <svg viewBox="0 0 40 40" className="size-full -rotate-90">
            <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="4" />
            <circle
              cx="20"
              cy="20"
              r="16"
              fill="none"
              stroke="var(--safe)"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={lit ? c * 0.18 : c}
              style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1) .15s" }}
            />
          </svg>
          <span className="text-safe absolute inset-0 grid place-items-center font-mono text-sm font-black">
            82
          </span>
        </div>
      );
    }
    case "read": {
      const words = "Steady trading. Main risk: young pool.".split(" ");
      return (
        <p
          aria-hidden
          className={cn(show, "max-w-[150px] text-right text-[11px] leading-snug font-semibold text-white")}
        >
          {words.map((w, k) => (
            <span
              key={k}
              className="transition-opacity duration-300"
              style={{ opacity: lit ? 1 : 0.25, transitionDelay: lit ? `${200 + k * 180}ms` : "0ms" }}
            >
              {w}{" "}
            </span>
          ))}
        </p>
      );
    }
    case "blink":
      return (
        <div aria-hidden className="flex gap-1">
          {["$1", "$5", "$10"].map((a, k) => (
            <span
              key={a}
              className="bg-honey text-honey-foreground rounded-lg px-1.5 py-1 text-[11px] font-black transition-all duration-300"
              style={{
                opacity: lit ? 1 : 0,
                transform: lit ? "translateY(0) scale(1)" : "translateY(6px) scale(0.8)",
                transitionDelay: lit ? `${120 + k * 120}ms` : "0ms",
              }}
            >
              {a}
            </span>
          ))}
        </div>
      );
    case "currency":
      return (
        <div aria-hidden className={cn(show, "text-honey relative h-8 w-16 font-mono text-2xl font-black")}>
          {["₦", "KSh", "₵", "R", "₹", "$"].map((sym, k) => (
            <span
              key={sym}
              className="ts-slot6 absolute inset-0 grid place-items-center"
              style={{ animationDelay: `${(k * 7) / 6}s` }}
            >
              {sym}
            </span>
          ))}
        </div>
      );
    case "streak":
      return (
        <div aria-hidden className={cn(show, "flex items-center gap-2")}>
          <Star
            className={cn(
              "size-6 transition-all duration-500",
              lit ? "fill-honey text-honey scale-110" : "text-white/40",
            )}
          />
          <span className="bg-honey/15 text-honey flex items-center gap-1 rounded-full px-2 py-1 text-xs font-black">
            <Flame className="size-3.5" /> 7
          </span>
        </div>
      );
    case "api":
      return (
        <code
          aria-hidden
          className="bg-sol-teal/10 text-sol-teal ring-sol-teal/30 max-w-[170px] overflow-hidden rounded-md px-1.5 py-1 font-mono text-[10px] whitespace-nowrap ring-1"
          style={{
            maxWidth: lit ? 170 : 0,
            opacity: lit ? 1 : 0,
            transition: lit ? "max-width 1.4s steps(26), opacity .2s" : "max-width .2s, opacity .2s",
          }}
        >
          /onchain/…/trending_pools
        </code>
      );
  }
}
