// Phase 0 probe: makes one real call to every CoinGecko endpoint Tailswipe
// depends on, saves a trimmed sample to docs/samples/, and prints a status
// table. Never prints the API key. Run with:
//   node --env-file=.env.local scripts/probe-endpoints.mjs
import { mkdir, writeFile } from "node:fs/promises";

const KEY = process.env.COINGECKO_API_KEY;
if (!KEY) {
  console.error("COINGECKO_API_KEY is not set in .env.local");
  process.exit(1);
}
const BASE = "https://pro-api.coingecko.com/api/v3";
const SOL = "So11111111111111111111111111111111111111112";
const OUT = new URL("../docs/samples/", import.meta.url);
await mkdir(OUT, { recursive: true });

/** Trim long arrays so samples stay small and readable. */
function trim(v, depth = 0) {
  if (Array.isArray(v)) return v.slice(0, depth === 0 ? 3 : 5).map((x) => trim(x, depth + 1));
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trim(x, depth + 1)]));
  }
  return v;
}

const results = [];
async function probe(name, path) {
  const t0 = Date.now();
  try {
    const res = await fetch(BASE + path, {
      headers: { "x-cg-pro-api-key": KEY, accept: "application/json" },
    });
    const ms = Date.now() - t0;
    const text = await res.text();
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      body = { raw: text.slice(0, 500) };
    }
    const rl = {};
    for (const [k, v] of res.headers) if (/rate|limit|credit/i.test(k)) rl[k] = v;
    results.push({ name, status: res.status, ms, rateHeaders: rl });
    await writeFile(
      new URL(`${name}.json`, OUT),
      JSON.stringify({ path, status: res.status, sample: trim(body) }, null, 2),
    );
    return res.ok ? body : null;
  } catch (e) {
    results.push({ name, status: "ERR", ms: Date.now() - t0, error: String(e) });
    return null;
  }
}

const inc = "include=base_token,quote_token,dex";
const trending = await probe("trending_pools", `/onchain/networks/solana/trending_pools?${inc}&page=1`);
await probe("new_pools", `/onchain/networks/solana/new_pools?${inc}&page=1`);
await probe(
  "megafilter",
  `/onchain/pools/megafilter?networks=solana&${inc}&sort=h24_volume_usd_desc&reserve_in_usd_min=50000&h24_volume_usd_min=50000&checks=good_gt_score`,
);

// Pick a non-SOL base token from the trending list for the per-token probes.
const pool =
  trending?.data?.find((p) => !p.relationships?.base_token?.data?.id?.endsWith(SOL)) ?? trending?.data?.[0];
const poolAddr = pool?.attributes?.address;
const mint = pool?.relationships?.base_token?.data?.id?.replace(/^solana_/, "");
const mints = (trending?.data ?? [])
  .map((p) => p.relationships?.base_token?.data?.id?.replace(/^solana_/, ""))
  .filter(Boolean)
  .slice(0, 5);

let info = null;
if (mint) {
  info = await probe("token_info", `/onchain/networks/solana/tokens/${mint}/info`);
  await probe("tokens_multi", `/onchain/networks/solana/tokens/multi/${mints.join(",")}`);
  await probe("top_holders", `/onchain/networks/solana/tokens/${mint}/top_holders`);
}
if (poolAddr) {
  await probe("pool_detail", `/onchain/networks/solana/pools/${poolAddr}?include=base_token,quote_token,dex`);
  await probe("ohlcv", `/onchain/networks/solana/pools/${poolAddr}/ohlcv/hour?aggregate=1&limit=48`);
}
const wallet = info?.data?.attributes?.developer_address ?? "5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1";
await probe("wallet_pnl", `/onchain/wallets/${wallet}/pnl?networks=solana&per_page=5`);
await probe("sol_price", `/onchain/simple/networks/solana/token_price/${SOL}?include_24hr_price_change=true`);
await probe("exchange_rates", `/exchange_rates`);

console.table(results.map(({ name, status, ms }) => ({ name, status, ms })));
const withRl = results.find((r) => r.rateHeaders && Object.keys(r.rateHeaders).length);
console.log("Rate-limit headers seen:", withRl ? Object.keys(withRl.rateHeaders) : "none");
