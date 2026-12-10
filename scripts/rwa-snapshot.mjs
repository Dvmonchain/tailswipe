// Regenerates lib/rwa/knownMints.json — every tokenized stock / ETF / commodity / pre-IPO mint on
// Solana in the CoinGecko RWA index — from a running Tailswipe server whose index is complete.
// Usage: pnpm rwa:snapshot [base-url]   (default http://localhost:3000)
import { writeFileSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3000";
const out = {};
for (const cls of ["stock", "etf", "commodity", "pre_ipo"]) {
  let cursor = 0;
  for (;;) {
    const res = await fetch(
      `${base}/api/assets?class=${cls}&showRisky=true&limit=100&solanaOnly=true&scope=solana&cursor=${cursor}`,
    );
    const d = await res.json();
    if (d.loading) throw new Error("The index is still loading: try again when it is complete.");
    for (const r of d.rows) {
      if (r.solanaMint && r.assetClass !== "meme")
        out[r.solanaMint] = [r.id, r.symbol, r.assetClass, r.rwa?.issuerName ?? null];
    }
    if (d.nextCursor == null) break;
    cursor = d.nextCursor;
  }
}
const keys = Object.keys(out).sort();
writeFileSync(
  new URL("../lib/rwa/knownMints.json", import.meta.url),
  `{\n${keys.map((k) => `${JSON.stringify(k)}:${JSON.stringify(out[k])}`).join(",\n")}\n}\n`,
);
console.log(`${keys.length} mints written`);
