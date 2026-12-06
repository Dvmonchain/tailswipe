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

| Missing | Behaviour |
|---|---|
| `ANTHROPIC_API_KEY` | Deterministic template summary, same UI |
| `UPSTASH_*` | In-memory LRU (server) + localStorage (client) |
| `JUPITER_API_KEY` | Keyless Jupiter tier (lower rate limit) |
| `SOLANA_RPC_URL` | Public mainnet RPC |
| `COINGECKO_API_KEY` | App shows a clear "server not configured" state |
