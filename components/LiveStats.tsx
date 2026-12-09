"use client";

import { useQuery } from "@tanstack/react-query";
import { EVENT_LABELS, type EventName, type StatsResponse } from "@/lib/analytics/events";
import { fetchJson } from "@/lib/client/api";
import { formatCountCompact } from "@/lib/format";

const SHOWN: EventName[] = [
  "feed_served",
  "swipe_skip",
  "swipe_buy",
  "quote",
  "swap_success",
  "token_page",
  "wallet_check",
  "share",
];

/** Public, anonymous usage counters from /api/stats. */
export function LiveStats() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["stats"],
    queryFn: () => fetchJson<StatsResponse>("/api/stats"),
    refetchInterval: 60_000,
  });
  if (isPending) return <div className="bg-muted/60 h-24 animate-pulse rounded-2xl" />;
  if (isError) return <p className="text-muted-foreground text-sm">Stats unavailable right now.</p>;
  return (
    <div className="space-y-2">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {SHOWN.map((e) => (
          <div key={e} className="border-border rounded-xl border p-3">
            <dt className="text-muted-foreground text-xs">{EVENT_LABELS[e]}</dt>
            <dd className="font-mono text-xl font-semibold tabular-nums">
              {formatCountCompact(data.totals[e] ?? 0)}
            </dd>
            <dd className="text-muted-foreground text-[11px]">
              {formatCountCompact(data.last7d[e] ?? 0)} this week
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-muted-foreground text-xs">
        Anonymous counts only: no wallets, IPs or cookies.{" "}
        {data.storage === "memory" ? "Counting since the server last restarted." : "Stored in Redis."}
      </p>
    </div>
  );
}
