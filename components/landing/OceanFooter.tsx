import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { CoinGeckoAttribution } from "@/components/CoinGeckoAttribution";
import { Logo } from "@/components/Logo";
import { BRAND_LINE, DISCLAIMER } from "@/lib/disclaimer";
import { OceanCanvas } from "./OceanCanvas";

/* ---------- Wave band: layered swells drifting at different speeds ---------- */

const PERIOD = 1440;
const H = 160;

/** A periodic curve sampled over two periods, so translateX(-50%) loops seamlessly. */
function curve(base: number, a1: number, a2: number, phase: number) {
  const pts: string[] = [];
  for (let x = 0; x <= PERIOD * 2; x += 24) {
    const t = (x / PERIOD) * Math.PI * 2;
    const y = base + a1 * Math.sin(t + phase) + a2 * Math.sin(2 * t + phase * 1.7);
    pts.push(`${x} ${y.toFixed(1)}`);
  }
  return pts;
}
const filled = (pts: string[]) => `M0 ${H} L${pts.join(" L")} L${PERIOD * 2} ${H} Z`;
const line = (pts: string[]) => `M${pts.join(" L")}`;

const LAYERS = [
  { d: filled(curve(54, 22, 8, 0.4)), fill: "#0b2340", dur: "38s", bob: "9s", amp: "5px" },
  { d: filled(curve(84, 24, 10, 2.1)), fill: "#04224f", dur: "27s", bob: "7s", amp: "7px" },
  { d: filled(curve(128, 16, 6, 4.0)), fill: "#08080b", dur: "19s", bob: "6s", amp: "4px" },
];
const GOLD = line(curve(80, 30, 9, 1.2));

function WaveBand() {
  return (
    <div className="relative h-24 overflow-hidden sm:h-36" aria-hidden>
      {LAYERS.map((l, i) => (
        <div
          key={i}
          className="ts-wave-bob absolute inset-0"
          style={{ ["--ts-bob" as string]: l.amp, ["--ts-bob-duration" as string]: l.bob }}
        >
          <div
            className="ts-wave absolute inset-y-0 left-0 w-[200%]"
            style={{ ["--ts-wave-duration" as string]: l.dur }}
          >
            <svg viewBox={`0 0 ${PERIOD * 2} ${H}`} preserveAspectRatio="none" className="size-full">
              <path d={l.d} fill={l.fill} />
              {i === 1 && (
                <path
                  d={GOLD}
                  fill="none"
                  stroke="var(--honey-deep)"
                  strokeWidth="2.2"
                  vectorEffect="non-scaling-stroke"
                  opacity="0.85"
                />
              )}
            </svg>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Footer ---------- */

const LINKS = [
  {
    title: "Product",
    items: [
      ["Start swiping", "/swipe"],
      ["Watchlist", "/saved"],
      ["My Snipes", "/wallet"],
      ["Check a wallet", "/wallet?tab=check"],
    ],
  },
  {
    title: "Learn",
    items: [
      ["How it works", "/#how-it-works"],
      ["Safety Score in full", "/how-it-works"],
    ],
  },
] as const;

export function OceanFooter() {
  return (
    <footer className="relative mt-10 bg-[#08080b]">
      <WaveBand />
      <div className="relative min-h-[600px] overflow-hidden sm:min-h-[540px]">
        <OceanCanvas horizon={0.36} className="max-sm:hidden" />
        <OceanCanvas horizon={0.28} className="sm:hidden" />

        <div className="relative z-10 mx-auto grid w-full max-w-6xl gap-8 px-5 pt-4 sm:grid-cols-[1.4fr_1fr_1fr] sm:pt-2">
          <div>
            <Logo animated />
            <p className="mt-4 max-w-sm text-2xl leading-tight font-black tracking-tight text-white sm:text-3xl">
              Ride the long tail. <span className="ts-honey-text">Skip the rugs.</span>
            </p>
            <Link
              href="/swipe"
              className="bg-honey text-honey-foreground mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-black hover:brightness-110"
            >
              Start swiping <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          {LINKS.map((col) => (
            <nav key={col.title} aria-label={col.title} className="max-sm:hidden">
              <p className="text-xs font-bold tracking-widest text-white/50 uppercase">{col.title}</p>
              <ul className="mt-3 space-y-2 text-sm">
                {col.items.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="text-white/80 hover:text-white">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/50 to-transparent pt-16">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-3 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-end">
            <div className="max-w-2xl min-w-0 space-y-1 [text-shadow:0_1px_3px_rgb(0_0_0/0.9)]">
              <p className="text-sm font-medium text-pretty text-white/90">{BRAND_LINE}</p>
              <p className="text-[11px] leading-snug text-pretty text-white/65">{DISCLAIMER}</p>
            </div>
            <CoinGeckoAttribution className="shrink-0 text-xs text-white/80" />
          </div>
        </div>
      </div>
    </footer>
  );
}
