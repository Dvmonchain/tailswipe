"use client";

import { Code2, Coins, Flame, Link2, ShieldCheck, Sparkles, Star } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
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
/* Skyline (deterministic, so server and browser draw the same city)    */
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
}
function towers(seed: number, minH: number, maxH: number): Tower[] {
  const r = rng(seed);
  const out: Tower[] = [];
  for (let x = -20; x < 1460;) {
    const w = Math.round(38 + r() * 74);
    out.push({ x, w, h: Math.round(minH + r() * (maxH - minH)) });
    x += w + Math.round(r() * 10);
  }
  return out;
}
const FAR = towers(7, 120, 300);
const NEAR = towers(21, 70, 230);
const TWINKLES = (() => {
  const r = rng(99);
  return Array.from({ length: 46 }, () => {
    const t = NEAR[Math.floor(r() * NEAR.length)]!;
    return {
      x: Math.round(t.x + 6 + r() * Math.max(4, t.w - 16)),
      y: Math.round(600 - t.h + 10 + r() * (t.h - 30)),
      d: (3 + r() * 6).toFixed(1),
      delay: (r() * 6).toFixed(1),
      warm: r() > 0.35,
    };
  });
})();
const STARS = (() => {
  const r = rng(5);
  return Array.from({ length: 70 }, () => ({
    x: (r() * 100).toFixed(1),
    y: (r() * 45).toFixed(1),
    s: r() > 0.85 ? 2 : 1,
    o: (0.25 + r() * 0.6).toFixed(2),
  }));
})();

function Skyline() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {STARS.map((s, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-white"
          style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, opacity: Number(s.o) }}
        />
      ))}
      <svg
        viewBox="0 0 1440 600"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-[78%] w-full"
      >
        <defs>
          <pattern id="bb-win-far" width="9" height="12" patternUnits="userSpaceOnUse">
            <rect width="9" height="12" fill="#0c0e18" />
            <rect x="2" y="3" width="4" height="5" fill="#f6c77a" opacity="0.10" />
          </pattern>
          <pattern id="bb-win-near" width="14" height="18" patternUnits="userSpaceOnUse">
            <rect width="14" height="18" fill="#090a12" />
            <rect x="3" y="4" width="7" height="8" fill="#ffd690" opacity="0.07" />
          </pattern>
          <pattern id="bb-win-near2" width="14" height="18" patternUnits="userSpaceOnUse">
            <rect width="14" height="18" fill="#090a12" />
            <rect x="3" y="4" width="7" height="8" fill="#9fd0ff" opacity="0.09" />
          </pattern>
          <linearGradient id="bb-haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3b2a55" stopOpacity="0" />
            <stop offset="1" stopColor="#3b2a55" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        {FAR.map((t, i) => (
          <rect
            key={`f${i}`}
            x={t.x}
            y={600 - t.h - 60}
            width={t.w}
            height={t.h + 60}
            fill="url(#bb-win-far)"
            opacity="0.8"
          />
        ))}
        <rect x="0" y="300" width="1440" height="300" fill="url(#bb-haze)" />
        {NEAR.map((t, i) => (
          <g key={`n${i}`}>
            <rect
              x={t.x}
              y={600 - t.h}
              width={t.w}
              height={t.h}
              fill={i % 3 ? "url(#bb-win-near)" : "url(#bb-win-near2)"}
            />
            {i % 4 === 0 && (
              <rect x={t.x + t.w / 2 - 1} y={600 - t.h - 18} width="2" height="18" fill="#1a1c26" />
            )}
          </g>
        ))}
        {TWINKLES.map((w, i) => (
          <rect
            key={`w${i}`}
            x={w.x}
            y={w.y}
            width="6"
            height="7"
            fill={w.warm ? "#ffcf7d" : "#a8d8ff"}
            className="ts-twinkle"
            style={{ ["--ts-tw" as string]: `${w.d}s`, animationDelay: `${w.delay}s` }}
          />
        ))}
      </svg>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section                                                              */
/* ------------------------------------------------------------------ */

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
      className="relative isolate mt-6 overflow-hidden bg-[linear-gradient(180deg,#05060a_0%,#0a0b16_45%,#141026_100%)] pt-16 pb-0"
    >
      <Skyline />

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
        <p className="text-muted-foreground mt-4 max-w-xl">
          Tonight&apos;s feature presentation, projected over the city.{" "}
          <span className="max-sm:hidden">Point at a panel to light it up.</span>
          <span className="sm:hidden">Scroll and each panel lights up.</span>
        </p>
      </div>

      {/* The tower */}
      <div className="relative z-10 mx-auto mt-10 w-full max-w-[1120px] px-3 sm:px-8">
        {/* Crown: antenna + aviation light */}
        <div
          aria-hidden
          className="relative mx-auto h-14 w-[38%] max-w-[300px] rounded-t-[20px] bg-[linear-gradient(180deg,#191b25,#10111a)]"
        >
          <div className="absolute -top-16 left-1/2 h-16 w-1 -translate-x-1/2 bg-[#262833]" />
          <span className="ts-beacon bg-danger absolute -top-[70px] left-1/2 size-2.5 -translate-x-1/2 rounded-full shadow-[0_0_16px_4px_var(--danger)]" />
        </div>

        <div className="relative rounded-t-[10px] bg-[linear-gradient(90deg,#0b0c13,#151722_18%,#11121b_50%,#151722_82%,#0b0c13)] px-3 pt-10 pb-40 shadow-[0_0_120px_-20px_color-mix(in_oklch,var(--honey)_25%,transparent)] sm:px-10 sm:pt-14 sm:pb-56">
          {/* facade texture */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-t-[10px] bg-[repeating-linear-gradient(90deg,transparent_0px,transparent_38px,rgba(255,255,255,0.025)_38px,rgba(255,255,255,0.025)_40px)]"
          />

          {/* Billboard lamps */}
          <div aria-hidden className="absolute inset-x-[10%] top-1 z-20 flex justify-between sm:top-3">
            {[0, 1, 2, 3].map((k) => (
              <div key={k} className={cn("relative", k > 0 && k < 3 && "max-sm:hidden")}>
                <div className="mx-auto h-4 w-0.5 bg-[#2a2c38]" />
                <div className="h-2.5 w-7 rounded-b-md bg-[#2f3140] shadow-[0_4px_12px_rgba(255,214,140,0.35)]" />
                <div className="absolute top-6 left-1/2 h-32 w-40 -translate-x-1/2 bg-[radial-gradient(50%_100%_at_50%_0%,rgba(255,220,160,0.16),transparent_70%)] sm:h-48 sm:w-64" />
              </div>
            ))}
          </div>

          {/* Billboard frame */}
          <div className="relative [perspective:1600px]">
            <div className="relative [transform:rotateX(3deg)] rounded-xl border-[5px] border-[#1d1f29] bg-[#04050a] p-2 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.05),0_0_90px_-10px_color-mix(in_oklch,var(--honey)_35%,transparent)] sm:border-[7px] sm:p-3">
              {/* bolts */}
              {["top-1 left-1", "top-1 right-1", "bottom-1 left-1", "bottom-1 right-1"].map((p) => (
                <span key={p} aria-hidden className={cn("absolute size-1.5 rounded-full bg-[#3a3d4b]", p)} />
              ))}
              {/* projected-light treatment */}
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-lg"
              >
                <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.05)_1px,transparent_1.2px)] [background-size:4px_4px]" />
                <div className="ts-sweep absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-transparent via-white/[0.04] to-transparent" />
              </div>
              <div className="mb-2 flex items-center justify-between px-1 font-mono text-[10px] tracking-widest text-white/60 uppercase sm:text-[11px]">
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
                className="ts-flicker grid gap-2 [transform-style:preserve-3d] sm:grid-cols-2 sm:gap-3 lg:grid-cols-3"
              >
                {FEATURES.map((f, i) => (
                  <Panel key={f.title} f={f} i={i} lit={lit === i} onEnter={enter} onLeave={leave} />
                ))}
              </ul>
            </div>
            {/* catwalk */}
            <div
              aria-hidden
              className="mx-4 mt-2 h-3 rounded-sm bg-[repeating-linear-gradient(90deg,#20222d_0px,#20222d_2px,transparent_2px,transparent_14px)] ring-1 ring-[#20222d]"
            />
          </div>
        </div>
      </div>

      {/* Street-level projector and its beam */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-28 sm:h-40">
        <div className="ts-flicker absolute bottom-10 left-1/2 h-[120px] w-[86%] max-w-[1000px] -translate-x-1/2 bg-[linear-gradient(0deg,rgba(255,226,170,0.28),rgba(255,226,170,0.04)_70%,transparent)] mix-blend-screen [clip-path:polygon(48.6%_100%,51.4%_100%,100%_0,0_0)] sm:bottom-14 sm:h-[168px]" />
        <div className="absolute inset-x-0 bottom-0 h-12 bg-[linear-gradient(180deg,#0d0e16,#07070b)] sm:h-16" />
        <svg
          viewBox="0 0 80 40"
          className="absolute bottom-6 left-1/2 w-16 -translate-x-1/2 sm:bottom-9 sm:w-20"
        >
          <rect x="8" y="10" width="64" height="22" rx="5" fill="#1d1f2a" stroke="#34374a" />
          <circle cx="40" cy="12" r="7" fill="#0c0d13" stroke="#44475a" />
          <circle cx="40" cy="12" r="3.5" fill="#ffe3a8" />
          <circle cx="40" cy="12" r="8" fill="#ffe3a8" opacity="0.25" />
          <rect x="16" y="32" width="6" height="6" fill="#16171f" />
          <rect x="58" y="32" width="6" height="6" fill="#16171f" />
        </svg>
      </div>
    </section>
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
