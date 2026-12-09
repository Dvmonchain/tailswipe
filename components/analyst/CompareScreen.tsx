"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeft, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ApiTag } from "@/components/api/ApiTag";
import { TokenAvatar } from "@/components/token/TokenAvatar";
import { assetHref, tradableLabel } from "@/lib/assets/links";
import { buyStatusCell } from "@/lib/rwa/buyUi";
import type { AssetRow } from "@/lib/assets/types";
import { fetchJson } from "@/lib/client/api";
import { clearCompare, toggleCompare, useComparePicks } from "@/lib/client/compare";
import { useMoney } from "@/lib/client/rates";
import { COMPARE_TFS, type CompareTf, parseCompareIds, periodChange } from "@/lib/compare/series";
import type { CompareResponse } from "@/lib/compare/server";
import { formatCountCompact } from "@/lib/format";
import { CLASS_LABEL } from "@/lib/rwa/display";
import { cn } from "@/lib/utils";

/** Categorical slots 1–3 (blue, orange, aqua), dark-surface steps; validated for all-pairs CVD. */
const SERIES = ["#338ced", "#e76624", "#00a888"] as const;
const DASH = ["", "6 4", "2 3"] as const; // second cue besides colour
const TF_LABEL: Record<CompareTf, string> = { "1d": "1D", "7d": "7D", "30d": "30D" };

const PAD = { l: 44, r: 64, t: 10, b: 22 };

const signed = (v: number | null, d = 1) =>
  v === null ? "—" : `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(d)}%`;

function nearest(points: [number, number][], t: number) {
  let best: [number, number] | null = null;
  for (const p of points) if (!best || Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p;
  return best;
}

function timeLabel(ms: number, tf: CompareTf) {
  const d = new Date(ms);
  return tf === "1d"
    ? d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        ...(tf === "7d" ? { hour: "numeric" } : {}),
      });
}

export function CompareScreen() {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const ids = useMemo(() => parseCompareIds(sp.get("ids")), [sp]);
  const tf = (COMPARE_TFS as readonly string[]).includes(sp.get("tf") ?? "")
    ? (sp.get("tf") as CompareTf)
    : "7d";
  const picks = useComparePicks();

  const go = (next: { ids?: string[]; tf?: CompareTf }) => {
    const qs = new URLSearchParams({ ids: (next.ids ?? ids).join(","), tf: next.tf ?? tf });
    router.replace(`${path}?${qs}`, { scroll: false });
  };

  const q = useQuery({
    queryKey: ["compare", ids.join(","), tf],
    queryFn: () =>
      fetchJson<CompareResponse>(`/api/compare?ids=${ids.map(encodeURIComponent).join(",")}&tf=${tf}`),
    enabled: ids.length > 0,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const d = q.data;

  // Keep the screener's compare tray in step with what's on screen (once rows with symbols load).
  useEffect(() => {
    if (!d?.rows.length) return;
    const want = d.rows.map((r) => r.id).join(",");
    if (picks.map((p) => p.id).join(",") === want) return;
    clearCompare();
    d.rows.forEach((r) => toggleCompare({ id: r.id, symbol: r.symbol }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sync once per loaded set
  }, [d]);

  const remove = (id: string) => go({ ids: ids.filter((x) => x !== id) });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link
            href="/analyst"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Screener
          </Link>
          <h1 className="text-2xl font-black tracking-tight">Compare</h1>
        </div>
        <div role="group" aria-label="Time range" className="flex gap-1">
          {COMPARE_TFS.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={t === tf}
              onClick={() => go({ tf: t })}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-white/10",
                t === tf ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {TF_LABEL[t]}
            </button>
          ))}
        </div>
      </div>

      {ids.length < 2 ? (
        <div className="text-muted-foreground rounded-2xl border border-dashed p-8 text-center text-sm">
          Pick 2 or 3 assets in the{" "}
          <Link href="/analyst" className="text-foreground underline">
            screener
          </Link>{" "}
          with the compare button, then press Compare.
        </div>
      ) : q.isError ? (
        <div className="rounded-2xl border border-dashed p-6 text-center text-sm">
          Couldn&apos;t load the comparison.{" "}
          <button type="button" className="underline" onClick={() => void q.refetch()}>
            Try again
          </button>
        </div>
      ) : !d ? (
        <div className="bg-muted/40 h-80 animate-pulse rounded-2xl" aria-hidden />
      ) : (
        <>
          {d.missing.length > 0 && (
            <p className="text-warn text-xs">
              {d.missing.length === 1 ? "One asset is" : `${d.missing.length} assets are`} no longer listed
              and {d.missing.length === 1 ? "was" : "were"} left out.
            </p>
          )}
          <CompareChart data={d} tf={tf} onRemove={remove} />
          <CompareTable rows={d.rows} series={d.series} onRemove={remove} />
        </>
      )}
      <ApiTag section="analyst.compare" />
    </div>
  );
}

function CompareChart({
  data,
  tf,
  onRemove,
}: {
  data: CompareResponse;
  tf: CompareTf;
  onRemove: (id: string) => void;
}) {
  const [hover, setHover] = useState<number | null>(null);
  // Drawn at the real pixel width so text stays readable on phones (no viewBox shrinking).
  const boxRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e!.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = W < 520 ? 220 : 260;
  const lines = data.rows.map((r, i) => ({
    row: r,
    color: SERIES[i]!,
    dash: DASH[i]!,
    points: data.series.find((s) => s.id === r.id)?.points ?? [],
  }));
  const drawn = lines.filter((l) => l.points.length > 1);
  const all = drawn.flatMap((l) => l.points);

  const geo = useMemo(() => {
    if (!all.length) return null;
    const t0 = Math.min(...all.map((p) => p[0]));
    const t1 = Math.max(...all.map((p) => p[0]));
    let lo = Math.min(0, ...all.map((p) => p[1]));
    let hi = Math.max(0, ...all.map((p) => p[1]));
    const padY = (hi - lo || 1) * 0.08;
    lo -= padY;
    hi += padY;
    const x = (t: number) => PAD.l + ((t - t0) / (t1 - t0 || 1)) * (W - PAD.l - PAD.r);
    const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
    // Round tick values (…, -10%, -5%, 0%, +5%, …) that always include 0%.
    const raw = (hi - lo) / 4;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= raw) ?? raw;
    const ticks: number[] = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step)
      ticks.push(Math.abs(v) < 1e-9 ? 0 : v);
    return { t0, t1, x, y, ticks };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when the data changes
  }, [data, W, H]);

  const tAt = hover !== null && geo ? geo.t0 + ((geo.t1 - geo.t0) * hover) / 100 : null;
  const readout =
    tAt === null
      ? null
      : drawn
          .map((l) => ({ l, p: nearest(l.points, tAt) }))
          .filter((x): x is { l: (typeof drawn)[number]; p: [number, number] } => !!x.p);

  const setFromX = (clientX: number, el: SVGSVGElement) => {
    const b = el.getBoundingClientRect();
    const sx = ((clientX - b.left) / b.width) * W;
    const f = (sx - PAD.l) / (W - PAD.l - PAD.r);
    setHover(Math.min(100, Math.max(0, f * 100)));
  };

  return (
    <section
      aria-label="Price change chart"
      className="rounded-2xl bg-white/[0.03] p-3 ring-1 ring-white/[0.06]"
    >
      {/* Legend: always present, with the period change and a remove button. */}
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs" aria-label="Legend">
        {lines.map((l) => (
          <li key={l.row.id} className="flex items-center gap-1.5">
            <svg width="22" height="8" aria-hidden>
              <line
                x1="1"
                y1="4"
                x2="21"
                y2="4"
                stroke={l.color}
                strokeWidth="2"
                strokeDasharray={l.dash}
                strokeLinecap="round"
              />
            </svg>
            <span className="font-semibold">{l.row.symbol}</span>
            <span className="text-muted-foreground font-mono tabular-nums">
              {signed(periodChange(l.points))}
            </span>
            {l.points.length < 2 && <span className="text-muted-foreground">(no chart)</span>}
            <button
              type="button"
              onClick={() => onRemove(l.row.id)}
              className="text-muted-foreground hover:text-foreground"
              aria-label={`Remove ${l.row.symbol}`}
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>

      {geo ? (
        <div
          ref={boxRef}
          tabIndex={0}
          role="img"
          aria-label={`% change over ${TF_LABEL[tf]}: ${drawn.map((l) => `${l.row.symbol} ${signed(periodChange(l.points))}`).join(", ")}. Use left and right arrow keys to read values.`}
          className="focus-visible:ring-ring overflow-hidden rounded-xl outline-none focus-visible:ring-2"
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            setHover((h) =>
              Math.min(
                100,
                Math.max(0, (h ?? (e.key === "ArrowLeft" ? 100 : 0)) + (e.key === "ArrowLeft" ? -2 : 2)),
              ),
            );
          }}
          onBlur={() => setHover(null)}
        >
          <svg
            viewBox={`0 0 ${W} ${H}`}
            width={W}
            height={H}
            className="block touch-pan-y"
            onPointerMove={(e) => setFromX(e.clientX, e.currentTarget)}
            onPointerDown={(e) => setFromX(e.clientX, e.currentTarget)}
            onPointerLeave={() => setHover(null)}
          >
            {geo.ticks.map((v, i) => (
              <g key={i}>
                <line x1={PAD.l} x2={W - PAD.r} y1={geo.y(v)} y2={geo.y(v)} stroke="rgba(255,255,255,0.06)" />
                <text
                  x={PAD.l - 6}
                  y={geo.y(v) + 3}
                  textAnchor="end"
                  className="fill-muted-foreground text-[10px]"
                >
                  {v === 0 ? "0%" : signed(v, Number.isInteger(v) ? 0 : 1)}
                </text>
              </g>
            ))}
            <line x1={PAD.l} x2={W - PAD.r} y1={geo.y(0)} y2={geo.y(0)} stroke="rgba(255,255,255,0.25)" />
            <text x={PAD.l} y={H - 6} className="fill-muted-foreground text-[10px]">
              {timeLabel(geo.t0, tf)}
            </text>
            <text x={W - PAD.r} y={H - 6} textAnchor="end" className="fill-muted-foreground text-[10px]">
              {timeLabel(geo.t1, tf)}
            </text>
            {drawn.map((l) => (
              <path
                key={l.row.id}
                d={l.points
                  .map((p, i) => `${i ? "L" : "M"}${geo.x(p[0]).toFixed(1)},${geo.y(p[1]).toFixed(1)}`)
                  .join(" ")}
                fill="none"
                stroke={l.color}
                strokeWidth={2}
                strokeDasharray={l.dash}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
            {/* Direct labels at line ends (≤ 3 series). */}
            {drawn.map((l) => {
              const last = l.points[l.points.length - 1]!;
              return (
                <text
                  key={l.row.id}
                  x={geo.x(last[0]) + 6}
                  y={geo.y(last[1]) + 3}
                  className="fill-foreground text-[10px] font-semibold"
                >
                  {l.row.symbol}
                </text>
              );
            })}
            {readout && tAt !== null && (
              <g>
                <line
                  x1={geo.x(tAt)}
                  x2={geo.x(tAt)}
                  y1={PAD.t}
                  y2={H - PAD.b}
                  stroke="rgba(255,255,255,0.35)"
                />
                {readout.map(({ l, p }) => (
                  <circle
                    key={l.row.id}
                    cx={geo.x(p[0])}
                    cy={geo.y(p[1])}
                    r={4}
                    fill={l.color}
                    stroke="#0e0f13"
                    strokeWidth={2}
                  />
                ))}
              </g>
            )}
          </svg>
        </div>
      ) : (
        <p className="text-muted-foreground py-10 text-center text-sm">No price history for this range.</p>
      )}

      <p role="status" className="text-muted-foreground mt-1 min-h-[18px] text-[11px]">
        {readout && tAt !== null ? (
          <>
            {timeLabel(tAt, tf)}:{" "}
            {readout.map(({ l, p }) => (
              <span key={l.row.id} className="mr-3">
                <span className="text-foreground font-semibold">{l.row.symbol}</span>{" "}
                <span className="font-mono tabular-nums">{signed(p[1], 2)}</span>
              </span>
            ))}
          </>
        ) : (
          "Each line is the % change since the start of the range, so different prices share one scale."
        )}
      </p>
    </section>
  );
}

function CompareTable({
  rows,
  series,
  onRemove,
}: {
  rows: AssetRow[];
  series: CompareResponse["series"];
  onRemove: (id: string) => void;
}) {
  const money = useMoney();
  const pctCls = (v: number | null) => (v === null ? "" : v >= 0 ? "text-safe" : "text-danger");
  const metrics: { label: string; cell: (r: AssetRow) => React.ReactNode }[] = [
    { label: "Class", cell: (r) => CLASS_LABEL[r.assetClass] },
    {
      label: "Price",
      cell: (r) => <span className="font-mono tabular-nums">{money(r.priceUsd, { subscript: true })}</span>,
    },
    {
      label: "1h",
      cell: (r) => (
        <span className={cn("font-mono tabular-nums", pctCls(r.change1hPct))}>{signed(r.change1hPct)}</span>
      ),
    },
    {
      label: "24h",
      cell: (r) => (
        <span className={cn("font-mono tabular-nums", pctCls(r.change24hPct))}>{signed(r.change24hPct)}</span>
      ),
    },
    {
      label: "7d",
      cell: (r) => (
        <span className={cn("font-mono tabular-nums", pctCls(r.change7dPct))}>{signed(r.change7dPct)}</span>
      ),
    },
    {
      label: "Range change",
      cell: (r) => {
        const v = periodChange(series.find((s) => s.id === r.id)?.points ?? []);
        return <span className={cn("font-mono tabular-nums", pctCls(v))}>{signed(v)}</span>;
      },
    },
    {
      label: "Market cap",
      cell: (r) => <span className="font-mono tabular-nums">{money(r.marketCapUsd, { compact: true })}</span>,
    },
    {
      label: "FDV",
      cell: (r) => <span className="font-mono tabular-nums">{money(r.fdvUsd, { compact: true })}</span>,
    },
    {
      label: "24h volume",
      cell: (r) => <span className="font-mono tabular-nums">{money(r.volume24hUsd, { compact: true })}</span>,
    },
    {
      label: "Solana liquidity",
      cell: (r) => (
        <span className="font-mono tabular-nums">{money(r.solanaLiquidityUsd, { compact: true })}</span>
      ),
    },
    {
      label: "Holders",
      cell: (r) => (
        <span className="font-mono tabular-nums">
          {r.holders === null ? "—" : formatCountCompact(r.holders)}
        </span>
      ),
    },
    {
      label: "Score",
      cell: (r) =>
        r.score ? (
          <span className="font-mono tabular-nums">
            {r.score.score}{" "}
            <span className="text-muted-foreground font-sans text-[11px]">
              {r.score.kind === "quality" ? "Quality" : "Safety"}
            </span>
          </span>
        ) : (
          "—"
        ),
    },
    { label: "Issuer", cell: (r) => r.rwa?.issuerName ?? "—" },
    { label: "Tradable", cell: (r) => tradableLabel(r).text },
    {
      label: "Buyable on Solana",
      cell: (r) => (r.assetClass === "meme" ? "—" : buyStatusCell(r.buyStatus).text),
    },
  ];
  return (
    <div className="overflow-x-auto rounded-2xl ring-1 ring-white/[0.06]">
      <table className="w-full text-sm">
        <caption className="sr-only">Side-by-side figures</caption>
        <thead className="bg-white/[0.03]">
          <tr>
            <th
              scope="col"
              className="text-muted-foreground w-36 px-3 py-2 text-left text-[11px] font-medium uppercase"
            >
              <span className="sr-only">Metric</span>
            </th>
            {rows.map((r, i) => (
              <th key={r.id} scope="col" className="min-w-[130px] px-3 py-2 text-left">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="block h-3 w-1 rounded-full"
                    style={{ background: SERIES[i] }}
                  />
                  <Link href={assetHref(r)} className="flex min-w-0 items-center gap-2 hover:underline">
                    <TokenAvatar src={r.imageUrl} symbol={r.symbol} size={24} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{r.symbol}</span>
                      <span className="text-muted-foreground block truncate text-[11px] font-normal">
                        {r.name}
                      </span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => onRemove(r.id)}
                    className="text-muted-foreground hover:text-foreground ml-auto"
                    aria-label={`Remove ${r.symbol} from compare`}
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-border/60 divide-y">
          {metrics.map((m) => (
            <tr key={m.label}>
              <th scope="row" className="text-muted-foreground px-3 py-1.5 text-left text-xs font-medium">
                {m.label}
              </th>
              {rows.map((r) => (
                <td key={r.id} className="px-3 py-1.5 text-xs">
                  {m.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
