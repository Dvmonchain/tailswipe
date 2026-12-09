"use client";

import { BarChart3, Coins, Landmark, Link2, ShieldCheck, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { CometMark } from "@/components/brand/CometMark";
import { fetchJson } from "@/lib/client/api";
import { useMoney, useRates } from "@/lib/client/rates";
import { formatMoney, type Currency } from "@/lib/currency";
import type { AssetRow } from "@/lib/assets/types";
import { useSettings } from "@/lib/client/settings";
import { tickerItems } from "@/lib/feed/ticker";
import type { FeedResponse } from "@/lib/feed/types";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Content                                                              */
/* ------------------------------------------------------------------ */

type DemoId = "shield" | "read" | "stocks" | "currency" | "analyst" | "blink";

const FEATURES: { Icon: typeof ShieldCheck; title: string; body: string; demo: DemoId }[] = [
  {
    Icon: ShieldCheck,
    title: "Two scores you can read",
    body: "Safety Score for memecoins, Quality Score for tokenized stocks. Green, yellow or red, every point explained.",
    demo: "shield",
  },
  {
    Icon: Landmark,
    title: "Stocks, ETFs and gold",
    body: "Tokenized Tesla, Nvidia, the S&P 500, gold and pre-IPO shares on Solana, from $1 in USDC.",
    demo: "stocks",
  },
  {
    Icon: Sparkles,
    title: "15-second read",
    body: "One short paragraph per card, memecoin or stock: what it is, how it trades, the main risk.",
    demo: "read",
  },
  {
    Icon: Coins,
    title: "Your money, your currency",
    body: "15 currencies at live CoinGecko rates: naira, shillings, cedis, rand, rupees and more. Tiny prices stay readable: $0.0₄123.",
    demo: "currency",
  },
  {
    Icon: BarChart3,
    title: "Analyst mode",
    body: "Screener, heatmap, compare and CSV export on a big screen. Same scores, same watchlist.",
    demo: "analyst",
  },
  {
    Icon: Link2,
    title: "Every card is a Blink",
    body: "Swipe up, tap Share: friends get a Blink link and buy $1, $5 or $10 with their own wallet.",
    demo: "blink",
  },
];

/* ------------------------------------------------------------------ */
/* Geometry: a real cylinder seen from the street, looking up           */
/* ------------------------------------------------------------------ */

interface Geo {
  stageW: number;
  stageH: number;
  R: number; // tower radius (px)
  step: number; // degrees per LED strip / glass facet
  span: number; // degrees the screen wraps
  persp: number; // camera distance
  tilt: number; // how far the camera looks up (deg)
  Hs: number; // screen height
  Hb: number; // brand band height
  gap: number; // glass between screen and band
  Hg: number; // ground floor
  street: number;
  wide: boolean;
}
const WIDE: Geo = {
  stageW: 1400,
  stageH: 1420,
  R: 600,
  step: 5,
  span: 110,
  persp: 1900,
  tilt: 8,
  Hs: 830,
  Hb: 118,
  gap: 22,
  Hg: 170,
  street: 34,
  wide: true,
};
const NARROW: Geo = {
  stageW: 460,
  stageH: 2060,
  R: 270,
  step: 6,
  span: 96,
  persp: 1500,
  tilt: 5,
  Hs: 1560,
  Hb: 92,
  gap: 14,
  Hg: 128,
  street: 22,
  wide: false,
};

const rad = (d: number) => (d * Math.PI) / 180;
const stripW = (g: Geo) => 2 * g.R * Math.tan(rad(g.step / 2));

// Sunlight from the upper left: how much light a facet facing `deg` receives.
const SUN = -48;
function shadeFor(deg: number, base = 0.5) {
  const lambert = Math.max(0, Math.cos(rad(deg - SUN)));
  return +(base - lambert * base * 0.85 + (1 - Math.cos(rad(deg))) * 0.25).toFixed(3);
}

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The city reflected in the curved glass: a skyline silhouette, wrapped round.
const REFLECTION = (() => {
  const r = rng(11);
  let d = "M0 600";
  for (let x = 0; x < 2400;) {
    const w = 60 + Math.round(r() * 140);
    const h = 140 + Math.round(r() * 380);
    d += ` L${x} ${600 - h} L${x + w} ${600 - h}`;
    x += w;
  }
  d += " L2400 600 Z";
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='2400' height='600' preserveAspectRatio='none'><path d='${d}' fill='%23314560' fill-opacity='0.3'/></svg>`;
  return `url("data:image/svg+xml,${svg.replace(/</g, "%3C").replace(/>/g, "%3E").replace(/"/g, "'")}")`;
})();

function glassBg(deg: number, k: number, w: number) {
  const a = shadeFor(deg, 0.42);
  const glint = Math.max(0, 1 - Math.abs(deg - SUN * 0.55) / 9);
  return [
    `linear-gradient(rgba(8,16,30,${a}),rgba(8,16,30,${a}))`,
    glint > 0
      ? `linear-gradient(180deg,rgba(255,255,255,${(glint * 0.55).toFixed(2)}) 0%,rgba(255,255,255,${(glint * 0.12).toFixed(2)}) 55%,transparent 80%)`
      : "linear-gradient(transparent,transparent)",
    "repeating-linear-gradient(180deg,rgba(16,26,42,0.62) 0 3px,rgba(255,255,255,0.06) 3px 4px,transparent 4px 36px)",
    `${REFLECTION} ${-(600 + k * w)}px 640px / 2400px 620px repeat-x`,
    "linear-gradient(180deg,#d4e6f6 0%,#a3c2e2 30%,#6f93bd 62%,#435f86 100%)",
  ].join(",");
}

/* ------------------------------------------------------------------ */
/* Section                                                              */
/* ------------------------------------------------------------------ */

const mq = "(min-width: 768px)";
function subscribe(cb: () => void) {
  const m = window.matchMedia(mq);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
const useWide = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia(mq).matches,
    () => true,
  );

export function Billboard() {
  const sectionRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [lit, setLit] = useState(0);
  const [held, setHeld] = useState(false);
  const [scale, setScale] = useState(0);
  const g = useWide() ? WIDE : NARROW;
  const money = useMoney();
  const { showRisky } = useSettings();
  // Same query (and cache) as the site's ticker strip: no extra CoinGecko calls.
  const { data } = useQuery({
    queryKey: ["ticker", "meme", showRisky],
    queryFn: () => fetchJson<FeedResponse>(`/api/feed?mode=trending&cursor=1&showRisky=${showRisky}`),
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
  const ticker: TickerItem[] = tickerItems(data?.cards ?? [], showRisky, 12).map((c) => ({
    key: c.mint,
    symbol: c.symbol,
    price: money(c.priceUsd, { subscript: true }),
    change: c.change24hPct,
    level: c.safety.level,
  }));

  const wall = useWallStreet(inView && g.wide);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Fit the fixed-size stage to the frame.
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setScale(e.contentRect.width / g.stageW));
    ro.observe(el);
    return () => ro.disconnect();
  }, [g.stageW]);

  // Like a real ad screen: rotate panels when nobody is pointing at one (wide screens).
  useEffect(() => {
    if (!inView || held || !g.wide) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setLit((n) => (n + 1) % FEATURES.length), 2600);
    return () => clearInterval(id);
  }, [inView, held, g.wide]);

  // Phones: the panel crossing the middle of the viewport lights up.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || g.wide || !scale) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setLit(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    frame.querySelectorAll("[data-i]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [g.wide, scale]);

  const enter = useCallback((i: number) => {
    setHeld(true);
    setLit(i);
  }, []);
  const leave = useCallback(() => setHeld(false), []);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="features-title"
      className="relative isolate mt-6 overflow-hidden pt-16 pb-20"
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
            Built for first-timers. From memecoins to Wall Street.
          </span>
        </h2>
        <p className="text-muted-foreground mt-4 max-w-xl">
          On the big screen, wrapped round a tower in the middle of the city.{" "}
          <span className="max-sm:hidden">Point at a panel to light it up.</span>
          <span className="sm:hidden">Scroll and each panel lights up.</span>
        </p>

        {/* Screen readers get the features as a plain list; the tower is a picture of it. */}
        <ul className="sr-only">
          {FEATURES.map((f) => (
            <li key={f.title}>
              <h3>{f.title}</h3>
              <p>{f.body}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative z-10 mx-auto mt-10 w-full max-w-[1240px] px-3 sm:px-6">
        <div
          ref={frameRef}
          aria-hidden
          className="relative w-full overflow-hidden rounded-[28px] bg-[#7fa6d4] shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
          style={{ aspectRatio: `${g.stageW} / ${g.stageH}` }}
        >
          <Sky />
          <div
            className="absolute top-0 left-0 origin-top-left transition-opacity duration-500"
            style={{
              width: g.stageW,
              height: g.stageH,
              transform: `scale(${scale || 0.0001})`,
              opacity: scale ? 1 : 0,
            }}
          >
            <Scene g={g} lit={lit} ticker={ticker} wall={wall} onEnter={enter} onLeave={leave} />
          </div>
          {/* lens: haze up top, street shadow below, soft vignette */}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(230,240,250,0.16),transparent_22%,transparent_70%,rgba(5,8,14,0.45))]" />
          <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_140px_rgba(0,0,0,0.35)]" />
        </div>
      </div>
    </section>
  );
}

function Sky() {
  return (
    <div className="absolute inset-0 bg-[linear-gradient(180deg,#2f6db5_0%,#5c93d0_30%,#8fb6e0_62%,#b4cfea_100%)]">
      <div className="absolute top-[4%] left-[58%] h-[9%] w-[34%] rounded-full bg-white/50 blur-2xl" />
      <div className="absolute top-[10%] left-[70%] h-[6%] w-[22%] rounded-full bg-white/60 blur-xl" />
      <div className="absolute top-[2%] left-[8%] h-[7%] w-[26%] rounded-full bg-white/30 blur-2xl" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The 3D scene                                                         */
/* ------------------------------------------------------------------ */

function Scene({
  g,
  lit,
  ticker,
  wall,
  onEnter,
  onLeave,
}: {
  g: Geo;
  lit: number;
  ticker: TickerItem[];
  wall: WallStreet | null;
  onEnter: (i: number) => void;
  onLeave: () => void;
}) {
  const w = stripW(g);
  const bottom = g.stageH - g.street; // ground line
  const groundTop = bottom - g.Hg;
  const bandTop = groundTop - g.Hb;
  const screenTop = bandTop - g.gap - g.Hs;
  const glassTop = -900;

  const facets = (from: number, to: number) => {
    const out: number[] = [];
    for (let d = from + g.step / 2; d < to; d += g.step) out.push(+d.toFixed(3));
    return out;
  };
  const ring = facets(-90, 90);
  const screen = facets(-g.span / 2, g.span / 2);
  const contentW = screen.length * w;
  const middle = Math.floor(screen.length / 2);

  const place = (deg: number, top: number, height: number, out = 0): React.CSSProperties => ({
    position: "absolute",
    left: -w / 2 - 0.5,
    top,
    width: w + 1,
    height,
    transform: `rotateY(${deg}deg) translateZ(${g.R + out}px)`,
    backfaceVisibility: "hidden",
  });

  return (
    <div className="absolute inset-0" style={{ perspective: g.persp, perspectiveOrigin: `50% ${bottom}px` }}>
      <div
        className="absolute inset-0 [transform-style:preserve-3d]"
        style={{ transform: `rotateX(${g.tilt}deg)`, transformOrigin: `50% ${bottom}px` }}
      >
        {g.wide && <Neighbours g={g} bottom={bottom} wall={wall} />}

        {/* The tower */}
        <div
          className="absolute top-0 [transform-style:preserve-3d]"
          style={{ left: g.stageW / 2, transform: `translateZ(${-g.R}px)` }}
        >
          {/* glass curtain wall */}
          {ring.map((deg, k) => (
            <div
              key={`g${deg}`}
              style={{
                ...place(deg, glassTop, groundTop - glassTop),
                background: glassBg(deg, k, w),
                borderLeft: "1px solid rgba(14,24,40,0.5)",
              }}
            />
          ))}

          {/* ground floor: lit lobby behind glass */}
          {ring.map((deg) => (
            <div
              key={`l${deg}`}
              style={{
                ...place(deg, groundTop, g.Hg, 1),
                background: [
                  `linear-gradient(rgba(0,0,0,${shadeFor(deg, 0.55)}),rgba(0,0,0,${shadeFor(deg, 0.55)}))`,
                  "linear-gradient(180deg,#151a25 0 16px,#0d1018 16px 22px,transparent 22px)",
                  "radial-gradient(120% 70% at 50% 100%,rgba(255,214,150,0.85),rgba(255,170,90,0.35) 55%,rgba(40,30,30,0.6))",
                ].join(","),
                borderLeft: "2px solid #0c0f17",
              }}
            />
          ))}

          {/* The wrap-around screen: each strip shows its slice of one shared layout */}
          {screen.map((deg, k) => (
            <div
              key={`s${deg}`}
              className="overflow-hidden"
              style={{ ...place(deg, screenTop, g.Hs, 3), background: "#050c22" }}
            >
              <div className="absolute top-0" style={{ left: -k * w, width: contentW, height: g.Hs }}>
                <ScreenContent
                  g={g}
                  lit={lit}
                  onEnter={onEnter}
                  onLeave={onLeave}
                  observe={!g.wide && k === middle}
                />
              </div>
              {/* LEDs dim as the surface turns away from the street */}
              <div
                className="ts-led pointer-events-none absolute inset-0"
                style={{
                  backgroundColor: `rgba(0,0,0,${(Math.pow(1 - Math.cos(rad(deg)), 0.9) * 0.75).toFixed(3)})`,
                }}
              />
            </div>
          ))}

          {/* screen bezels */}
          {screen.map((deg) => (
            <div key={`bt${deg}`} style={{ ...place(deg, screenTop - 10, 10, 3), background: "#0b0f19" }} />
          ))}
          {screen.map((deg) => (
            <div key={`bb${deg}`} style={{ ...place(deg, screenTop + g.Hs, 10, 3), background: "#0b0f19" }} />
          ))}

          {/* Brand band, where the exchange's name sits on the real thing */}
          {screen.map((deg, k) => (
            <div
              key={`b${deg}`}
              className="overflow-hidden"
              style={{ ...place(deg, bandTop, g.Hb, 3), background: "#03050c" }}
            >
              <div className="absolute top-0" style={{ left: -k * w, width: contentW, height: g.Hb }}>
                <BrandBand g={g} />
              </div>
              <div
                className="ts-led pointer-events-none absolute inset-0"
                style={{
                  backgroundColor: `rgba(0,0,0,${(Math.pow(1 - Math.cos(rad(deg)), 0.9) * 0.75).toFixed(3)})`,
                }}
              />
            </div>
          ))}

          {/* Live ticker wrapped round the lobby, under the canopy */}
          {screen.map((deg, k) => (
            <div
              key={`t${deg}`}
              className="pointer-events-none overflow-hidden"
              style={{ ...place(deg, groundTop + 22, g.wide ? 62 : 46, 4), background: "#020309" }}
            >
              <div className="absolute top-0" style={{ left: -k * w, width: contentW, height: "100%" }}>
                <TickerBand g={g} items={ticker} />
              </div>
              <div
                className="ts-led absolute inset-0"
                style={{
                  backgroundColor: `rgba(0,0,0,${(Math.pow(1 - Math.cos(rad(deg)), 0.9) * 0.75).toFixed(3)})`,
                }}
              />
            </div>
          ))}
        </div>

        {/* sidewalk */}
        <div
          className="absolute inset-x-[-20%] bg-[linear-gradient(180deg,#5b5f68,#33363e)]"
          style={{ top: bottom, height: g.street + 40 }}
        />
      </div>
    </div>
  );
}

/* Limestone on the left, a dark glass tower with its own screen on the right. */
function Neighbours({ g, bottom, wall }: { g: Geo; bottom: number; wall: WallStreet | null }) {
  const h = 3200;
  const reach = g.R * 1.18;
  return (
    <>
      <div
        className="absolute overflow-hidden"
        style={{
          width: 1600,
          height: h * 0.62,
          top: bottom - h * 0.62,
          left: g.stageW / 2 - reach - 1600,
          transformOrigin: "right center",
          transform: `translateZ(${-g.R * 0.9}px) rotateY(68deg)`,
          background: [
            "linear-gradient(90deg,rgba(0,0,0,0.5),rgba(0,0,0,0.15))",
            "linear-gradient(90deg,#b5a891 0 26px,transparent 26px) 0 0 / 72px 58px",
            "linear-gradient(180deg,#b5a891 0 20px,transparent 20px) 0 0 / 72px 58px",
            "linear-gradient(180deg,#3b4658,#1e2633)",
          ].join(","),
        }}
      >
        {/* Vertical LED banner on the side facing the street: the Wall Street half of the story. */}
        <WallStreetBanner wall={wall} top={h * 0.62 - bottom - 120} />
      </div>
      <div
        className="absolute"
        style={{
          width: 1600,
          height: h,
          top: bottom - h,
          left: g.stageW / 2 + reach,
          transformOrigin: "left center",
          transform: `translateZ(${-g.R * 0.9}px) rotateY(-66deg)`,
          background: [
            "linear-gradient(90deg,rgba(0,0,0,0.05),rgba(0,0,0,0.45))",
            "repeating-linear-gradient(180deg,#1b2635 0 12px,transparent 12px 44px)",
            "repeating-linear-gradient(90deg,rgba(12,18,28,0.7) 0 3px,transparent 3px 64px)",
            "linear-gradient(104deg,transparent 30%,rgba(255,255,255,0.35) 38%,transparent 46%)",
            "linear-gradient(180deg,#9ab9d8,#5d7da0 45%,#2c3f58)",
          ].join(","),
        }}
      >
        {/* portrait ad screen lower down, like the one beside the real tower */}
        <div
          className="absolute overflow-hidden rounded-sm bg-[#06091a] ring-8 ring-[#0b0e16]"
          style={{ left: 140, top: h - 900, width: 460, height: 720 }}
        >
          <div className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_30%,rgba(255,196,60,0.35),transparent_70%)]" />
          <div className="absolute inset-x-10 top-12 rounded-[34px] bg-[#0f1530] p-8 ring-2 ring-white/10">
            <div className="flex items-center justify-between">
              <div className="size-20 rounded-full bg-[linear-gradient(135deg,#9945ff,#14f195)]" />
              <div className="grid size-24 place-items-center rounded-full ring-[10px] ring-[#7bdc5a]">
                <span className="text-4xl font-black text-white">84</span>
              </div>
            </div>
            <p className="mt-8 text-5xl font-black text-white">$QI</p>
            <p className="mt-3 text-3xl font-bold text-[#7bdc5a]">+21.2% · Safer</p>
            <div className="mt-8 h-24 rounded-xl bg-[linear-gradient(180deg,rgba(123,220,90,0.35),transparent)]" />
          </div>
          <p className="absolute inset-x-0 bottom-14 text-center text-5xl font-black text-[#ffd23f]">
            Swipe right
          </p>
          <div className="ts-led absolute inset-0" />
        </div>
      </div>
    </>
  );
}

interface TickerItem {
  key: string;
  symbol: string;
  price: string;
  change: number | null;
  level: "green" | "yellow" | "red";
}
const TICK_DOT = { green: "bg-safe", yellow: "bg-warn", red: "bg-danger" } as const;

/** The lobby ticker: live trending pools crawling round the tower, like the real square. */
function TickerBand({ g, items }: { g: Geo; items: TickerItem[] }) {
  return (
    <div
      className={cn(
        "flex h-full items-center overflow-hidden border-y-2 border-[#0b0f19] font-mono font-bold whitespace-nowrap",
        g.wide ? "text-[26px]" : "text-[19px]",
      )}
    >
      {items.length === 0 ? (
        <span className="text-honey w-full text-center tracking-[0.3em]">LIVE · SOLANA · LOADING</span>
      ) : (
        <div
          className="ts-marquee flex w-max gap-12"
          style={{ ["--ts-marquee-duration" as string]: `${items.length * 4}s` }}
        >
          {[...items, ...items].map((t, i) => {
            const up = (t.change ?? 0) >= 0;
            return (
              <span key={`${t.key}-${i}`} className="flex items-center gap-3">
                {i % items.length === 0 && (
                  <span className="text-honey flex items-center gap-2 pr-4 tracking-[0.2em]">
                    <span className="bg-honey size-3 rounded-full" /> LIVE
                  </span>
                )}
                <span className={cn("size-3 rounded-full", TICK_DOT[t.level])} />
                <span className="text-white">${t.symbol}</span>
                <span className="text-white/55">{t.price}</span>
                <span className={up ? "text-safe" : "text-danger"}>
                  {t.change === null ? "" : `${up ? "+" : ""}${t.change.toFixed(1)}%`}
                </span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BrandBand({ g }: { g: Geo }) {
  return (
    <div className="ts-led flex h-full items-center justify-center gap-14 bg-[linear-gradient(180deg,#05070f,#0a0d1a)] whitespace-nowrap">
      <span
        className={cn(
          "font-mono font-bold tracking-[0.2em] text-white/70 uppercase",
          g.wide ? "text-[15px]" : "hidden",
        )}
      >
        Memecoins + stocks on Solana
      </span>
      <span className={cn("flex items-center", g.wide ? "gap-5" : "mx-auto gap-3")}>
        <CometMark className={g.wide ? "h-16 w-auto" : "h-11 w-auto"} />
        <span className={cn("font-black tracking-tight text-white", g.wide ? "text-[64px]" : "text-[40px]")}>
          Tailswipe
        </span>
      </span>
      <span
        className={cn(
          "text-honey font-mono font-bold tracking-[0.2em] uppercase",
          g.wide ? "text-[15px]" : "hidden",
        )}
      >
        Data by CoinGecko API
      </span>
    </div>
  );
}

function ScreenContent({
  g,
  lit,
  onEnter,
  onLeave,
  observe,
}: {
  g: Geo;
  lit: number;
  onEnter: (i: number) => void;
  onLeave: () => void;
  observe: boolean;
}) {
  return (
    <div
      className={cn(
        "relative flex h-full flex-col bg-[radial-gradient(90%_60%_at_50%_0%,#13286b,transparent_70%),linear-gradient(180deg,#0a1a4f,#050c22)]",
        g.wide ? "px-[7%] pt-7 pb-8" : "px-[9%] pt-6 pb-6",
      )}
    >
      <div
        className={cn(
          "flex items-center justify-between font-mono font-bold tracking-[0.25em] text-white/70 uppercase",
          g.wide ? "mb-6 text-base" : "mb-4 text-xs",
        )}
      >
        <span className="flex items-center gap-2">
          <span className="bg-safe size-2.5 animate-pulse rounded-full" /> Now showing
        </span>
        <span className="text-white/90">
          {String(lit + 1).padStart(2, "0")} / {String(FEATURES.length).padStart(2, "0")}
        </span>
      </div>
      <ul
        className={cn(
          "grid flex-1",
          g.wide ? "min-h-0 grid-cols-3 grid-rows-2 gap-5" : "min-h-0 grid-rows-6 gap-3.5",
        )}
      >
        {FEATURES.map((f, i) => (
          <Panel
            key={f.title}
            f={f}
            i={i}
            lit={lit === i}
            big={g.wide}
            observe={observe}
            onEnter={onEnter}
            onLeave={onLeave}
          />
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* A screen panel: lights up, glows and plays its mini demo on hover     */
/* ------------------------------------------------------------------ */

function Panel({
  f,
  i,
  lit,
  big,
  observe,
  onEnter,
  onLeave,
}: {
  f: (typeof FEATURES)[number];
  i: number;
  lit: boolean;
  big: boolean;
  observe: boolean;
  onEnter: (i: number) => void;
  onLeave: () => void;
}) {
  return (
    <li
      data-i={observe ? i : undefined}
      onPointerEnter={() => onEnter(i)}
      onPointerDown={() => onEnter(i)}
      onPointerLeave={onLeave}
      className={cn(
        "relative isolate overflow-hidden rounded-[22px] ring-2 transition-[transform,background-color,box-shadow] duration-300 ease-out",
        big ? "p-8" : "p-6",
        lit
          ? "ring-honey/80 z-10 scale-[1.03] bg-[#16245a] shadow-[0_0_60px_-6px_var(--honey)]"
          : "bg-[#0a1640]/90 ring-white/10",
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(90%_80%_at_20%_0%,color-mix(in_oklch,var(--honey)_28%,transparent),transparent_65%)] transition-opacity duration-300",
          lit ? "opacity-100" : "opacity-0",
        )}
      />
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "grid place-items-center rounded-2xl transition-all duration-300",
            big ? "size-16" : "size-12",
            lit
              ? "bg-honey text-honey-foreground scale-110 shadow-[0_0_28px_-2px_var(--honey)]"
              : "bg-honey/15 text-honey",
          )}
        >
          <f.Icon className={big ? "size-8" : "size-6"} />
        </span>
        <Demo id={f.demo} lit={lit} />
      </div>
      <h3
        className={cn("font-black text-white", big ? "mt-5 text-[28px] leading-tight" : "mt-4 text-[22px]")}
      >
        {f.title}
      </h3>
      <p className={cn("leading-relaxed text-white/80", big ? "mt-2 text-[19px]" : "mt-1.5 text-[16px]")}>
        {f.body}
      </p>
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
      return <CurrencyDemo lit={lit} />;
    case "stocks":
      return <StocksDemo lit={lit} />;
    case "analyst":
      return (
        <div aria-hidden className={cn(show, "flex h-12 items-end gap-1")}>
          {[0.45, 0.8, 0.6, 1, 0.7].map((h, k) => (
            <span
              key={k}
              className={cn("w-2.5 rounded-t-[3px]", k === 3 ? "bg-safe" : "bg-white/35")}
              style={{
                height: lit ? `${h * 100}%` : "10%",
                transition: "height .6s cubic-bezier(.2,.8,.2,1)",
                transitionDelay: lit ? `${100 + k * 90}ms` : "0ms",
              }}
            />
          ))}
        </div>
      );
  }
}

/** Live: what one US dollar is worth right now, stepping through currencies (yours first). */
const CURRENCY_TOUR: Currency[] = ["NGN", "KES", "GHS", "ZAR", "INR", "EUR", "BRL"];
function CurrencyDemo({ lit }: { lit: boolean }) {
  const { currency } = useSettings();
  const fx = useRates().data?.fx;
  const tour = [...new Set<Currency>([currency === "USD" ? "NGN" : currency, ...CURRENCY_TOUR])].filter(
    (c) => fx?.[c],
  );
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!lit || tour.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setK((n) => n + 1), 1100);
    return () => clearInterval(id);
  }, [lit, tour.length]);
  if (!fx || tour.length === 0) return null;
  // Not lit: always the visitor's own currency.
  const cur = lit ? tour[k % tour.length]! : tour[0]!;
  return (
    <div aria-hidden className="text-right">
      <span className="block font-mono text-[11px] font-bold text-white/60">$1 now =</span>
      <span key={cur} className="ts-pop text-honey block font-mono text-2xl font-black tabular-nums">
        {formatMoney(fx[cur]!, cur, { whole: true })}
      </span>
    </div>
  );
}

/** Live: the three busiest tokenized stocks right now (same cached query as the landing page). */
function StocksDemo({ lit }: { lit: boolean }) {
  const { data } = useQuery({
    queryKey: ["assets", "class=stock&limit=3&sort=volume&dir=desc"],
    queryFn: () => fetchJson<{ rows: AssetRow[] }>("/api/assets?class=stock&limit=3&sort=volume&dir=desc"),
    staleTime: 60_000,
  });
  const rows = data?.rows ?? [];
  return (
    <div aria-hidden className="flex flex-col items-end gap-1">
      {rows.map((r, k) => (
        <span
          key={r.id}
          className="flex items-center gap-1.5 rounded-lg bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white transition-all duration-300"
          style={{
            opacity: lit ? 1 : 0,
            transform: lit ? "translateX(0)" : "translateX(10px)",
            transitionDelay: lit ? `${100 + k * 120}ms` : "0ms",
          }}
        >
          {r.symbol}
          <span className={(r.change24hPct ?? 0) >= 0 ? "text-safe" : "text-danger"}>
            {r.change24hPct == null
              ? ""
              : `${r.change24hPct >= 0 ? "+" : "−"}${Math.abs(r.change24hPct).toFixed(1)}%`}
          </span>
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* "Wall Street on Solana": vertical banner on the limestone building   */
/* ------------------------------------------------------------------ */

interface WallStreet {
  /** checked: passed the $1 test buy; false = traded on Solana, test buy still running. */
  rows: { id: string; symbol: string; change: number | null; gold: boolean; checked: boolean }[];
  /** Tokenized assets that passed the $1 test buy on Solana right now; null while loading. */
  buyable: number | null;
  /** Some shown rows are still being checked (a fresh server, e.g. a new Vercel instance). */
  checking: boolean;
}

type AssetsPage = { rows: AssetRow[]; total: number };
const assetsUrl = (q: string, status: "buyable" | "checking" = "buyable") =>
  `/api/assets?${q}&buyStatus=${status}${status === "checking" ? "&minLiquidity=10000" : ""}&sort=volume&dir=desc&showRisky=true`;

/**
 * Live data for the banner: the most traded tokenized stocks and gold that passed the $1 test buy,
 * and how many tokenized assets are buyable on Solana now. Only fetched while the billboard is on
 * screen (wide layouts), from the app's own cached screener (no extra CoinGecko calls per visit).
 */
function useWallStreet(enabled: boolean): WallStreet | null {
  const opts = { enabled, staleTime: 5 * 60_000 } as const;
  const stock = useQuery({
    ...opts,
    queryKey: ["wall", "stock"],
    queryFn: () => fetchJson<AssetsPage>(assetsUrl("class=stock&limit=3")),
  });
  const gold = useQuery({
    ...opts,
    queryKey: ["wall", "commodity"],
    queryFn: () => fetchJson<AssetsPage>(assetsUrl("class=commodity&limit=1")),
  });
  const etf = useQuery({
    ...opts,
    queryKey: ["wall", "etf"],
    queryFn: () => fetchJson<AssetsPage>(assetsUrl("class=etf&limit=1")),
  });
  const pre = useQuery({
    ...opts,
    queryKey: ["wall", "pre_ipo"],
    queryFn: () => fetchJson<AssetsPage>(assetsUrl("class=pre_ipo&limit=1")),
  });
  // Fresh server: until the test buys finish, fill the sign with liquid Solana tokens still being
  // checked (shown without the ✓), instead of leaving it empty.
  const stockShort = stock.data !== undefined && stock.data.rows.length < 3;
  const goldShort = gold.data !== undefined && gold.data.rows.length < 1;
  const stockChecking = useQuery({
    ...opts,
    enabled: enabled && stockShort,
    queryKey: ["wall", "stock", "checking"],
    queryFn: () => fetchJson<AssetsPage>(assetsUrl("class=stock&limit=3", "checking")),
  });
  const goldChecking = useQuery({
    ...opts,
    enabled: enabled && goldShort,
    queryKey: ["wall", "commodity", "checking"],
    queryFn: () => fetchJson<AssetsPage>(assetsUrl("class=commodity&limit=1", "checking")),
  });
  if (!stock.data) return null;
  const pick = (r: AssetRow, isGold: boolean, checked: boolean) => ({
    id: r.id,
    symbol: r.symbol,
    change: r.change24hPct,
    gold: isGold,
    checked,
  });
  const stocks = [
    ...stock.data.rows.map((r) => pick(r, false, true)),
    ...(stockShort ? (stockChecking.data?.rows ?? []) : []).map((r) => pick(r, false, false)),
  ].slice(0, 3);
  const golds = [
    ...(gold.data?.rows ?? []).map((r) => pick(r, true, true)),
    ...(goldShort ? (goldChecking.data?.rows ?? []) : []).map((r) => pick(r, true, false)),
  ].slice(0, 1);
  const rows = [...stocks, ...golds];
  const parts = [stock.data, gold.data, etf.data, pre.data];
  const buyable = parts.every(Boolean) ? parts.reduce((n, p) => n + (p?.total ?? 0), 0) : null;
  return { rows, buyable, checking: rows.some((r) => !r.checked) };
}

/** Big, few words: the facade is seen side-on, so every line is a headline. */
function WallStreetBanner({ wall, top }: { wall: WallStreet | null; top: number }) {
  return (
    <div
      className="absolute overflow-hidden rounded-md bg-[#04081a] ring-[10px] ring-[#0b0e16]"
      style={{ right: 26, top, width: 300, height: 1240 }}
    >
      <div className="absolute inset-0 bg-[radial-gradient(90%_40%_at_50%_0%,rgba(56,189,248,0.3),transparent_70%)]" />
      <div className="relative flex h-full flex-col items-end px-6 py-10 text-right text-white">
        <p className="text-[58px] leading-[0.92] font-black tracking-tight">
          WALL
          <br />
          STREET
          <br />
          <span className="text-[#ffd23f]">
            ON
            <br />
            SOLANA
          </span>
        </p>
        <div className="mt-7 h-1.5 w-full rounded bg-white/15" />
        <ul className="mt-5 w-full flex-1 space-y-4">
          {(wall?.rows ?? []).map((r, k) => (
            <li key={r.id} className="ts-wall-row font-mono" style={{ animationDelay: `${k * 160}ms` }}>
              <span className="flex items-baseline justify-end gap-3">
                <span className="text-[44px] leading-none font-black">{r.symbol}</span>
                {r.checked ? (
                  <span className="text-safe text-[40px] leading-none font-black">✓</span>
                ) : (
                  <span
                    className="text-[40px] leading-none font-black text-white/40"
                    title="Test buy running"
                  >
                    …
                  </span>
                )}
              </span>
              <span className="mt-1 flex items-baseline justify-end gap-3">
                {r.gold && <span className="text-[26px] font-bold text-[#ffd23f]">GOLD</span>}
                <span
                  className={cn("text-[28px] font-bold", (r.change ?? 0) >= 0 ? "text-safe" : "text-danger")}
                >
                  {r.change == null ? "" : `${r.change >= 0 ? "+" : "−"}${Math.abs(r.change).toFixed(1)}%`}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <div className="h-1.5 w-full rounded bg-white/15" />
        <p className="mt-5 text-[84px] leading-none font-black tabular-nums">
          {wall?.buyable == null ? "—" : wall.buyable.toLocaleString("en-US")}
        </p>
        <p className="mt-2 text-[34px] leading-tight font-bold text-white/85">
          buyable on
          <br />
          Solana now
        </p>
        {wall?.checking && (
          <p className="mt-2 text-[22px] font-semibold text-white/60">… more being checked</p>
        )}
        <p className="mt-5 text-[20px] leading-snug font-semibold text-white/60">
          ✓ passed a real
          <br />
          $1 test buy
          <br />
          Data by CoinGecko API
        </p>
      </div>
      <div className="ts-led ts-wall-scan pointer-events-none absolute inset-0" />
    </div>
  );
}
