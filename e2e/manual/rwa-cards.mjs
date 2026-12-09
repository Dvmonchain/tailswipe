// Prints 10 real RWA cards with their Asset Quality Scores from the running dev server.
// Usage: node e2e/manual/rwa-cards.mjs http://localhost:3100
const base = process.argv[2] ?? "http://localhost:3100";
const get = async (q) => (await fetch(`${base}/api/assets?${q}`)).json();

const pick = new Map();
const take = (rows, n) => {
  for (const r of rows) {
    if (n <= 0) break;
    if (!pick.has(r.id) && r.solanaMint) {
      pick.set(r.id, r);
      n--;
    }
  }
};
take((await get("class=stock&sort=volume&limit=20")).rows, 4);
take((await get("class=etf&sort=volume&limit=20")).rows, 2);
take((await get("class=commodity&sort=volume&limit=20")).rows, 1);
take((await get("class=pre_ipo&sort=volume&limit=20")).rows, 1);
take((await get("class=all&level=yellow&sort=volume&limit=20")).rows, 1);
take((await get("class=all&level=red&sort=volume&limit=20")).rows, 1);

const usd = (n) =>
  n == null
    ? "—"
    : n >= 1e6
      ? `$${(n / 1e6).toFixed(1)}M`
      : n >= 1e3
        ? `$${(n / 1e3).toFixed(0)}K`
        : `$${n.toFixed(2)}`;
const pct = (n) => (n == null ? "—" : `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`);
let i = 0;
for (const r of pick.values()) {
  i++;
  const w = r.rwa;
  console.log(
    `\n${i}. ${r.symbol} · ${r.name}  [${r.assetClass}]  ${r.score?.level?.toUpperCase()} ${r.score?.score}/100` +
      `\n   issuer: ${w.issuerName ?? "unknown"}${w.issuerRecognized ? " ✓" : " (not recognised)"} · underlying ${w.underlying}` +
      `\n   price ${usd(r.priceUsd)} · market avg ${usd(w.referencePriceUsd)} · tracking ${pct(w.trackingPct)} · 24h ${pct(r.change24hPct)}` +
      `\n   Solana liquidity ${usd(r.solanaLiquidityUsd)} · 24h vol ${usd(r.volume24hUsd)} · holders ${r.holders ?? "—"} · venues ${w.venueCount ?? "—"} · Jupiter ${r.tradable}` +
      `\n   reasons: ${r.score?.reasons.map((x) => `[${x.tone}] ${x.text}`).join(" | ")}`,
  );
}
