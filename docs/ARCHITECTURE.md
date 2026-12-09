# Tailswipe — Architecture

> Swipe the long tail, skip the rugs.

## One-paragraph overview

Tailswipe is a single Next.js (App Router) app. The browser only ever talks to
our own `/api/*` routes. Those routes call CoinGecko (market + safety data),
Jupiter (swap orders), and optionally Anthropic (summaries) and Upstash Redis
(shared cache). Every external call happens server-side, so no API key reaches
the browser. The wallet signs transactions client-side; our server never holds
a private key.

```mermaid
flowchart LR
  subgraph Browser
    UI[Swipe UI<br/>React + Framer Motion]
    WA[Wallet adapter<br/>Phantom / Solflare / Backpack]
    LS[(localStorage<br/>settings, My Snipes)]
  end

  subgraph "Next.js server (Vercel)"
    API[/api/* route handlers<br/>zod + rate limit/]
    ENR[Enrichment pipeline]
    SAFE[Safety engine v1<br/>pure function]
    SUM[Summary service<br/>Claude or template]
    CG[lib/coingecko<br/>typed client, cache,<br/>retry, dedupe]
    CACHE[(Cache<br/>Upstash Redis or in-memory LRU)]
  end

  CGAPI[(CoinGecko Pro API<br/>onchain + exchange_rates)]
  JUP[(Jupiter Swap API V2)]
  ANT[(Anthropic API)]
  SOL[(Solana mainnet)]

  UI -->|fetch| API
  API --> ENR --> CG --> CGAPI
  ENR --> SAFE
  API --> SUM --> ANT
  CG <--> CACHE
  SUM <--> CACHE
  API -->|/swap/order, /swap/execute| JUP
  UI --> WA -->|sign| UI
  JUP --> SOL
  UI <--> LS
```

## Folder layout (target)

```
app/
  (marketing)/page.tsx        Landing
  swipe/page.tsx              Feed (core screen)
  token/[mint]/page.tsx       Detail
  wallet/page.tsx             My Snipes + risk check
  how-it-works/page.tsx       Methodology
  api/…                       Route handlers (see table below)
components/                   UI (cards, sheets, badges, shadcn primitives)
lib/
  coingecko/                  client.ts, schemas.ts, endpoints.ts, registry.ts (server-only)
  safety/                     config.ts, score.ts (+ tests) — pure, no I/O
  feed/                       enrichment pipeline → FeedCard[]
  summary/                    Claude call + deterministic template
  jupiter/                    order/execute proxy helpers (server-only)
  cache/                      Redis-or-LRU adapter
  currency/                   fiat conversion, lamports math (+ tests)
  api/                        error shape, rate limiter, zod helpers
docs/
  samples/                    Sanitized real API responses (Phase 0)
  DECISIONS.md                Log of judgment calls
```

## Request flow: the feed

1. `GET /api/feed?mode=trending` hits the cache (60s TTL for trending).
2. On a miss, it fetches the pool list (with `include=base_token,quote_token,dex`).
3. Dedupe by base-token mint; drop majors/stables (SOL, wSOL, USDC, USDT, …).
4. For each remaining mint, fetch `/tokens/{mint}/info` (10 min cache, shared
   by every user), with limited concurrency and de-duplication.
5. Run the safety engine → `{ score, level, flags, reasons }`.
6. Attach a cached summary if one exists (summaries are generated in a batch
   for the next ~5 cards via `POST /api/summary`).
7. Return `FeedCard[]` + `nextCursor`. Prices are returned in USD; the client
   converts with `/api/rates`, so switching currency doesn't need a refetch.

## Request flow: a swap

0. While the buy sheet is open, it shows a live preview from `GET /api/swap/order`
   without `taker`. That is a quote only: no transaction, cached 8s on the
   server, refreshed every 20s.
1. The user taps Buy, and the client calls
   `GET /api/swap/order?inputMint&outputMint&amount&taker`.
2. The server validates the request (zod; input must be SOL/USDC; mint format;
   $100 cap priced with CoinGecko SOL) and proxies Jupiter `GET /order`, adding
   `x-api-key` if set.
3. The client deserializes the base64 `VersionedTransaction`, and the user
   approves in their wallet (`signTransaction`).
4. Client: `POST /api/swap/execute { signedTransaction, requestId, lastValidBlockHeight }`.
5. The server checks that it is a signed versioned transaction, proxies Jupiter
   `POST /execute`, and maps error codes to plain English (`lib/swap/errors.ts`).
6. The client records the snipe in localStorage, per wallet (D22).

Balance checks (SOL + USDC) run before step 1, via
`/api/wallet/:address/balances` on the server RPC. A 0.003 SOL reserve is
kept for rent and fees (D20).

## Rate-limit strategy (CoinGecko)

- One shared server cache, so 100 users scrolling trending cost one upstream call per minute.
- In-flight de-duplication: concurrent identical requests share one promise.
- Retry with backoff on 429/5xx, honouring `retry-after`.
- Rate-limit headers are logged at debug level.
- Token info is cached for 10 minutes, so safety data is never fetched per card per user.

## Degradation matrix

| Missing             | Behaviour                                       |
| ------------------- | ----------------------------------------------- |
| `ANTHROPIC_API_KEY` | Deterministic template summary, same UI         |
| `UPSTASH_*`         | In-memory LRU (server) + localStorage (client)  |
| `JUPITER_API_KEY`   | Keyless Jupiter tier (lower rate limit)         |
| `SOLANA_RPC_URL`    | Public mainnet RPC                              |
| `COINGECKO_API_KEY` | App shows a clear "server not configured" state |

---

# Expansion (Dec 2026): stocks, ETFs and real-world assets, plus Analyst mode

This section covers the expansion plan from step E0. The findings come from
the current CoinGecko docs (llms.txt, read 8 Dec 2026) and from real test
calls. The samples are in `docs/samples/rwa_*.json`, `global*.json`,
`fear_greed_chart.json`, `categories_*`, `coins_markets_tokenized_stock.json`,
`megafilter_coins_solana.json` and `demo_plan_required_401.json`.

## What the docs and test calls showed (and where they differ from the spec)

| Finding                                                                                                                                                                                                         | Effect on the plan                                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An RWA id is the **underlying asset** (`nvidia`, `gold`). Each RWA has many **tokens**, one per issuer and chain. NVIDIA has 14 tokens, 4 of them on Solana (xStocks NVDAx, Ondo NVDAon, Backpack, Securitize). | A swipe card is one **Solana token** (mint + issuer), grouped under its RWA (the underlying).                                                                                                                          |
| `asset_type` is only `stock`, `etf` or `commodity`. There is no pre-IPO type in `/rwas`.                                                                                                                        | `pre_ipo` comes from the coin category `tokenized-pre-ipo-stocks` (14 Solana tokens, e.g. OpenAI, SpaceX, Kalshi). Its tab shows only while that category returns Solana tokens.                                       |
| The docs say: "`tokenized_market_data` reflects the aggregated onchain tokenized market, not the underlying asset's spot market." No field in `/rwas/{id}` holds the real stock price.                          | The price-tracking factor is labelled **"vs. market average"** (the token compared with the average across all tokenized versions), never "vs. underlying".                                                            |
| `/rwas/{id}/tickers` and `/rwas/{id}/market_chart` are paid-only. On the free tier they return HTTP 401 "exclusive to Basic plan or above" (seen in a real call).                                               | Tailswipe runs on a Pro/Analyst key, so both are live. Any 401/403 from CoinGecko is logged loudly and returned as `KEY_REJECTED`.                                                                                     |
| `/global` already includes `fear_and_greed_index`.                                                                                                                                                              | The market strip uses it for the latest value, plus the Pro `/global/market_cap_chart` for the 7-day trend line.                                                                                                       |
| `/coins/megafilter` (Analyst+) filters by `asset_platform_id=solana` and `category`, but returns only 20 per page.                                                                                              | Available on our Analyst key.                                                                                                                                                                                          |
| **Existing features that are Pro-only:** the pools megafilter (today's default _Fresh_ feed and _Safer_), tokens multi, top holders, wallet PnL and token OHLCV.                                                | All live on our Pro/Analyst key. (A Demo-key mode with local fallbacks was built in E1 and removed on 8 Dec: the app runs only on the Pro API.)                                                                        |
| Jupiter keyless `/order` allows **0.5 requests per second**.                                                                                                                                                    | The `tradable` check cannot run for hundreds of mints on a cold start. A background queue checks the most liquid mints first, and results are cached for 30 min. The buy sheet's live quote is always the final check. |

## API plan

- The app runs only on the CoinGecko **Pro API**: `pro-api.coingecko.com`
  with the `x-cg-pro-api-key` header, set from `COINGECKO_API_KEY` on the
  server. There is no free/Demo mode and no fallback data.
- A refused key (401/403) is logged loudly in the server log (never the key
  itself) and returned to the browser as `KEY_REJECTED`.
- `pnpm test:live` (scripts/live-check.mjs) drives every data feature of a
  running app against the real API and fails if any returns no data.

## RWA resolver (`lib/rwa/resolver.ts`, server-only)

These are the batched steps. The numbers are CoinGecko calls per full refresh.

1. `/rwas/markets?per_page=250` takes 5 pages and returns every tokenized RWA
   with its RWA-level market data (the reference "market average" price).
2. `/rwas/{id}?tokens=true` is called for each tokenized RWA, 5 at a time,
   **highest volume first**. It maps token → RWA → issuer → Solana mint. This
   step is the costly one, about 1,100 calls. It runs progressively: the top
   ~150 by volume finish in under 20 s (the cold-start target), and the rest
   continue in the background.
3. `/rwas/issuers/list` (1 call) gives the recognised issuers.
4. `/onchain/networks/solana/tokens/multi/{≤30 mints}` (Pro) gives Solana
   price, liquidity (`total_reserve_in_usd`) and 24h volume, in about 20
   calls.
5. `/coins/markets?category=tokenized-pre-ipo-stocks` and
   `/coins/{id}` platforms handle pre-IPO tokens.
6. **Tradable:** a Jupiter `/order` $1 USDC quote at 0.5 RPS, most liquid
   first, cached 30 min. Each result is `true`, `false` or `pending`.
   - The swipe feed shows only Solana tokens that are `tradable` (or
     `pending` with liquidity of $10K or more).
   - The buy sheet re-quotes live in every case.
   - Tokens without a Solana mint appear only in Analyst mode, labelled "Not
     on Solana — view only".
7. The universe is cached for 6 h (Redis if configured, otherwise memory) as
   one record: `{ builtAt, partial, assets[] }`.
   - The first request starts the resolver in the background. The meme feed
     never waits for it.
   - The RWA tabs show "Loading tokenized stocks…" while `partial` is true.
   - `GET /api/admin/rwa/refresh` (requires `ADMIN_SECRET`; turned off when
     it's unset) forces a rebuild.

## Asset Quality Score (`lib/safety/rwa.ts`, pure)

| Factor                                | Weight | Source                                                                                                                                                                    |
| ------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Issuer recognised                     | 25%    | `/rwas/issuers/list`                                                                                                                                                      |
| Solana liquidity depth                | 25%    | onchain `total_reserve_in_usd`                                                                                                                                            |
| Price tracking **vs. market average** | 20%    | Solana price vs. `/rwas` `current_price`. Over 2% is a warning; over 5% is red. With no reference, the factor is "unknown" and its weight is shared out among the others. |
| 24h volume on Solana                  | 15%    | onchain                                                                                                                                                                   |
| Venue diversity                       | 10%    | `/rwas/{id}/tickers` `total` (if the call fails it's unknown and its weight is shared out)                                                                                |
| Holders                               | 5%     | onchain info `holders.count`                                                                                                                                              |

- Mint and freeze authority are shown as information only ("Issuer-controlled
  — normal for regulated tokenized stocks").
- **Hard red:** no Solana liquidity, tracking off by more than 5%, or an
  unknown issuer.
- The meme Safety Score v1 is unchanged. The badge reads "Safety" on memes
  and "Quality" on RWAs.

## Normalised types (`lib/assets/types.ts`, zod)

- `AssetClass = 'meme' | 'stock' | 'etf' | 'commodity' | 'pre_ipo' | 'other'`.
- `AssetRow` is the screener row. It merges memes and RWAs and carries
  `issuer`, `underlying`, `solanaMint | null`, `tradable` and `score`.
- `AssetDetail` and `FeedCard` are extended with the optional `rwa` block.

## US market hours (`lib/rwa/marketHours.ts`, pure)

- NYSE regular session is 09:30–16:00 in America/New_York, Monday to Friday.
- NYSE full-day holidays for 2026–2027 come from a static calendar. That's a
  schedule, not market data.
- 13:00 early closes are included.
- When the market is closed, the card says: "Token trades 24/7; price may
  drift from the underlying until the market reopens."

## New routes

Built in E2:

- `/api/feed?assetClass=all|meme|stock|etf|commodity|pre_ipo&mode=`.
  - Memes and All take `trending|fresh|safer`; the RWA classes take
    `movers|liquid|newest`.
  - All mixes one tokenized-asset card (most liquid) after every 3 meme
    cards.
  - Shared with the /swipe first paint through `lib/feed/swipe.ts`.
- `/api/asset/[id]`: row, swipe card, and other tokenized versions of the
  same underlying (id = CoinGecko coin id, e.g. `tesla-xstock`).
  - `/chart?tf=1d|7d|30d|1y&rwa=`: the token's price from
    `/coins/{id}/market_chart`, plus the market-average line
    from `/rwas/{id}/market_chart` (Pro only).
  - `/venues?rwa=`: `/rwas/{id}/tickers`.
- Page: `/asset/[id]`. Meme tokens keep `/token/[mint]`.

Built in E3 (Analyst mode P0):

- `/api/assets`: the screener. Memes (rows from the cached Trending,
  Fresh and Safer feed pages) are merged with tokenized assets (from the RWA
  universe) into one `AssetRow` list. The shared pure helper
  `lib/assets/query.ts` filters (class, level, issuer, min liquidity,
  min volume, search), sorts (11 keys, unknowns last) and pages it. It adds
  no CoinGecko calls when the feeds are warm.
- `/api/market/overview`: the market strip.
  - `/global` gives total market cap, 24h change, volume, BTC dominance and
    the latest fear & greed.
  - `/global/decentralized_finance_defi` gives DeFi market cap.
  - `/global/market_cap_chart?days=7` gives the trend line (Pro only).
  - Tokenized-stock and all-RWA totals are sums of the `/rwas/markets`
    figures in the cached universe (no extra call).
- `/api/watchlist` (POST): optional sync of the watchlist across devices.
  The wallet signs a message (no transaction) that binds the wallet, a
  timestamp (accepted for 5 min) and a SHA-256 of the uploaded list. It is
  verified with Node's built-in Ed25519. Lists merge by mint and are stored
  in Redis when configured, else in server memory.
- Page `/analyst`: market strip, asset-class switcher, filters kept in the
  URL, a sortable table on desktop and cards on phones, a star on every
  Solana row, and rows linking to `/asset/[id]` (tokenized assets) or
  `/token/[mint]` (memes). Non-Solana assets are marked "Not on Solana ·
  view only".
- Nav: a Swipe | Analyst toggle in the header (desktop), in the asset-class
  row (phones), and in the sidebar.

Built in E4 (Analyst P1):

- `/api/compare?ids=a,b,c&tf=1d|7d|30d`: up to 3 screener rows plus a
  price line for each, indexed to % change from the start of the range (one
  axis, never two scales). Tokenized assets use `/coins/{id}/market_chart`
  (or the RWA average for view-only ones). Memes use pool OHLCV. Page:
  `/analyst/compare`. Assets are picked in the screener with the compare
  button and collected in a tray; the picks are kept per browser tab.
- `/api/export.csv?<screener filters>`: every row that matches the filters,
  not just the visible page (up to 5,000), as CSV. The first line is always
  `# Data by CoinGecko API — exported <YYYY-MM-DD HH:MM:SS> UTC`. Cells that
  look like spreadsheet formulas are defused.
- `/api/market/heatmap?group=tokenized|memes|sectors`: one
  `/coins/categories` call (cached 10 min) drawn as a squarified treemap:
  area = market cap, colour = 24h change.
  - When a category's own 24h figure is above 25%, it's recomputed from its
    coins (`/coins/markets?category=`, market-cap weighted), because
    CoinGecko's category figure jumps when coins join or leave.
  - Cells for stocks, ETFs, commodities, pre-IPO and Solana memes open the
    matching screener tab.

## Call budget (Analyst plan: 500 calls/min)

| Job                      | Calls  | How often                                   |
| ------------------------ | ------ | ------------------------------------------- |
| Full RWA universe        | ~1,150 | every 6 h, spread over minutes at ≤ 300/min |
| Solana liquidity refresh | ~20    | every 5 min                                 |
| Markets refresh          | 5      | every 5 min                                 |
| Market strip             | 2–4    | every 5 min                                 |
| Per detail view          | 2–3    | cached 5–10 min, shared by all users        |

These are shared by every user, so the cost doesn't grow with traffic.
