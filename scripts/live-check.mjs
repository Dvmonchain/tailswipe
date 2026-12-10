#!/usr/bin/env node
/**
 * Live check: drives every data feature of a RUNNING Tailswipe against the real CoinGecko Pro API
 * (no mocks, no fixtures). Each step must answer 200 with real data.
 *
 *   pnpm dev                          # in one terminal (uses COINGECKO_API_KEY from .env.local)
 *   pnpm test:live                    # defaults to http://localhost:3000
 *   BASE_URL=https://… pnpm test:live # or point it at the deployed app
 *
 * Prints only statuses and counts; never prints keys.
 */
const BASE = (process.env.BASE_URL ?? process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const results = [];

async function step(name, path, check, init) {
  const t0 = Date.now();
  let body = null;
  let status = 0;
  try {
    // RWA data is built in the background on a cold server: wait for it (up to ~3 min).
    for (let i = 0; i < 36; i++) {
      const res = await fetch(BASE + path, { ...init, signal: AbortSignal.timeout(60_000) });
      status = res.status;
      const text = await res.text();
      body = text.startsWith("{") || text.startsWith("[") ? JSON.parse(text) : text;
      if (status === 200 && body && body.loading === true && i < 35) {
        await new Promise((r) => setTimeout(r, 5_000));
        continue;
      }
      break;
    }
    if (status !== 200)
      throw new Error(
        `HTTP ${status} ${typeof body === "object" ? JSON.stringify(body?.error ?? body).slice(0, 160) : String(body).slice(0, 160)}`,
      );
    const note = check(body);
    results.push({ ok: true, name, ms: Date.now() - t0, note });
  } catch (e) {
    results.push({ ok: false, name, ms: Date.now() - t0, note: e.message });
    body = null;
  }
  return body;
}

function must(cond, msg) {
  if (!cond) throw new Error(msg);
}
const n = (x) => (typeof x === "number" ? x : Number(x));

await step("Health: CoinGecko key loaded", "/api/health", (b) => {
  must(b.integrations?.coingecko === true, "COINGECKO_API_KEY not loaded");
  return "key present";
});

// --- Swipe: meme feeds (Trending, Fresh = pools megafilter, Safer = megafilter + GT score)
let meme = null;
for (const mode of ["trending", "fresh", "safer"]) {
  const b = await step(`Feed ${mode}`, `/api/feed?mode=${mode}&cursor=1&showRisky=true`, (b) => {
    must(Array.isArray(b.cards) && b.cards.length > 0, "no cards");
    must(
      b.cards.every((c) => c.safety && typeof c.safety.score === "number"),
      "card missing safety score",
    );
    return `${b.cards.length} cards`;
  });
  if (!meme && b?.cards?.length) meme = b.cards[0];
}

// --- Swipe: tokenized assets
let rwaCard = null;
for (const mode of ["movers", "liquid", "newest"]) {
  const b = await step(
    `RWA feed ${mode} (stocks)`,
    `/api/feed?mode=${mode}&assetClass=stock&cursor=1&showRisky=true`,
    (b) => {
      must(Array.isArray(b.cards), "no cards array");
      if (mode !== "newest") must(b.cards.length > 0, "no cards");
      return `${b.cards.length} cards`;
    },
  );
  if (!rwaCard && b?.cards?.length) rwaCard = b.cards[0];
}

// --- Token detail (meme)
if (meme) {
  const m = meme.mint;
  await step("Token detail", `/api/token/${m}?pool=${meme.poolAddress}`, (b) => {
    must(b && typeof b === "object", "empty");
    return meme.symbol;
  });
  for (const tf of ["1h", "24h", "7d", "30d"]) {
    await step(`Token chart ${tf}`, `/api/token/${m}/chart?tf=${tf}&pool=${meme.poolAddress}`, (b) => {
      const pts = b.candles ?? b.points ?? b.prices ?? b.ohlcv ?? [];
      must(Array.isArray(pts) && pts.length > 0, "no points");
      return `${pts.length} points`;
    });
  }
  const h = await step("Top holders", `/api/token/${m}/holders`, (b) => {
    must(Array.isArray(b.holders) && b.holders.length > 0, "no holders");
    return `${b.holders.length} holders`;
  });
  await step("Live prices (tokens/multi)", `/api/prices?mints=${m}`, (b) => {
    must(n(b.prices?.[m]?.priceUsd) > 0, "no price");
    return `$${b.prices[m].priceUsd}`;
  });
  const wallet = h?.holders?.find((x) => !x.label)?.address;
  if (wallet) {
    await step("Wallet report (PnL)", `/api/wallet/${wallet}/report`, () => "ok");
  }
}

await step("Search", "/api/search?q=bonk", (b) => {
  // Grouped results (Memes, Stocks, ETFs…), as the search box shows them.
  const list = (b.groups ?? []).flatMap((g) => g.items ?? []);
  must(list.length > 0, "no results");
  must(
    list.some((i) => i.symbol?.toLowerCase() === "bonk"),
    "Bonk not in results",
  );
  return `${list.length} results in ${b.groups.length} group(s)`;
});
await step("Currency rates", "/api/rates", (b) => {
  must(b.fx && b.fx.USD === 1 && Object.keys(b.fx).length > 3, "no rates");
  return `${Object.keys(b.fx).length} currencies`;
});

// --- Analyst
const all = await step("Screener (all)", "/api/assets?class=all&showRisky=true&limit=50", (b) => {
  must(b.total > 100, `only ${b.total} assets`);
  must(b.rows.length > 0, "no rows");
  return `${b.total} assets, ${b.issuers?.length ?? 0} issuers`;
});
await step(
  "Screener: stocks, green, by volume",
  "/api/assets?class=stock&level=green&sort=volume&dir=desc",
  (b) => {
    must(b.rows.length > 0, "no green stocks");
    must(
      b.rows.every((r) => r.assetClass === "stock" && r.score?.level === "green"),
      "filter not applied",
    );
    const v = b.rows.map((r) => r.volume24hUsd ?? -1);
    must(
      v.every((x, i) => i === 0 || x <= v[i - 1]),
      "not sorted by volume",
    );
    return `${b.rows.length} rows, top ${b.rows[0].symbol}`;
  },
);
await step("Screener: memes", "/api/assets?class=meme&showRisky=true", (b) => {
  must(b.rows.length > 0, "no meme rows");
  return `${b.total} memes`;
});
await step("Market strip", "/api/market/overview", (b) => {
  must(b.totalMarketCapUsd > 0, "no market cap");
  must(b.defiMarketCapUsd > 0, "no DeFi market cap");
  must(b.fearGreed && b.fearGreed.value >= 0, "no fear & greed");
  must(Array.isArray(b.marketCapTrend) && b.marketCapTrend.length > 2, "no 7d trend (Pro)");
  must(b.tokenizedStocks?.marketCapUsd > 0, "no tokenized-stock total");
  return `mcap ${(b.totalMarketCapUsd / 1e12).toFixed(2)}T, F&G ${b.fearGreed.value}`;
});

// --- Asset detail (tokenized)
const assetRow = all?.rows?.find((r) => r.assetClass !== "meme" && r.solanaMint) ?? null;
if (assetRow) {
  const id = assetRow.id;
  const d = await step("Asset detail", `/api/asset/${id}`, (b) => {
    must(b.row?.id === id, "wrong asset");
    return `${b.row.symbol} (${b.row.rwa?.issuerName ?? "?"})`;
  });
  const rwa = d?.row?.rwa?.rwaId ?? assetRow.rwa?.rwaId;
  for (const tf of ["1d", "7d", "30d", "1y"]) {
    await step(`Asset chart ${tf}`, `/api/asset/${id}/chart?tf=${tf}&rwa=${rwa}`, (b) => {
      must(b.prices.length > 1, "no prices");
      return `${b.prices.length} points${b.average ? ", with market average" : ""}`;
    });
  }
  await step("Asset venues (RWA tickers)", `/api/asset/${id}/venues?rwa=${rwa}`, (b) => {
    must(Array.isArray(b.venues) && b.venues.length > 0, "no venues");
    return `${b.venues.length} venues`;
  });
} else {
  results.push({ ok: false, name: "Asset detail", ms: 0, note: "no tokenized Solana row found" });
}

// --- Analyst P1: heatmap, compare, CSV export
for (const group of ["tokenized", "memes", "sectors"]) {
  await step(`Heatmap ${group}`, `/api/market/heatmap?group=${group}`, (b) => {
    must(b.cells.length > 5, "too few categories");
    must(
      b.cells.every((c) => c.marketCapUsd > 0),
      "category without market cap",
    );
    must(
      b.cells.every(
        (c) => c.change24hPct === null || Math.abs(c.change24hPct) <= 25 || c.changeSource === "coins",
      ),
      "suspect change not recomputed",
    );
    return `${b.cells.length} categories`;
  });
}
const cmpIds = [
  assetRow?.id,
  all?.rows?.find((r) => r.assetClass !== "meme" && r.solanaMint && r.id !== assetRow?.id)?.id,
  meme?.mint,
].filter(Boolean);
for (const tf of ["1d", "7d", "30d"]) {
  await step(
    `Compare ${cmpIds.length} assets ${tf}`,
    `/api/compare?ids=${cmpIds.join(",")}&tf=${tf}`,
    (b) => {
      must(b.rows.length >= 2, `only ${b.rows.length} rows`);
      const drawn = b.series.filter((x) => x.points.length > 1);
      must(drawn.length >= 2, "fewer than 2 price lines");
      return b.series
        .map((x) => `${b.rows.find((r) => r.id === x.id)?.symbol} ${x.points.length}pts`)
        .join(", ");
    },
  );
}
await step("CSV export (stocks, green)", "/api/export.csv?class=stock&level=green", (b) => {
  const lines = String(b).trim().split(/\r?\n/);
  must(
    /^# Data by CoinGecko API — exported \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} UTC$/.test(lines[0]),
    "missing attribution line",
  );
  must(lines[1].startsWith("Asset,Symbol,Class"), "missing header");
  must(lines.length > 10, "too few rows");
  return `${lines.length - 2} rows`;
});

// --- Report
const pad = (s, w) => String(s).padEnd(w);
console.log(`\nLive check against ${BASE}\n`);
for (const r of results)
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${pad(r.name, 38)} ${pad(r.ms + "ms", 8)} ${r.note ?? ""}`);
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
