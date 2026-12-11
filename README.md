# Tailswipe

**Swipe the long tail of Solana: memecoins and tokenized stocks, ETFs and
commodities.** Tailswipe has two modes:

- **Swipe:** trending and brand-new Solana tokens become swipeable cards. Each
  card has a plain-English summary, a transparent green / yellow / red score,
  and prices in your local currency.
  - Memecoins get a **Safety Score**.
  - Tokenized assets (xStocks, Ondo, Backpack, Securitize, Paxos…) get an **Asset Quality
    Score**.
  - Swipe right to micro-buy ($1 by default) through Jupiter, approved in your
    own wallet.
- **Analyst:** a desktop-first screener of every Solana asset across classes,
  with:
  - a market strip
  - side-by-side compare
  - CSV export
  - a category heatmap
  - a watchlist shared with Swipe

Built for the **Long Tail Solana Hackathon** (CoinGecko API × Superteam).
Everything runs live on the **CoinGecko Pro API**: there is no mock or demo
data in the app.

> Not financial advice. Crypto and tokenized assets are high risk, and
> tokenized stocks and commodities are not the underlying assets themselves.
>
> Red (high-risk) tokens are hidden by default and need an extra confirmation
> to buy. Tokenized assets may not be available in your country.

**Live app:** https://tailswipe.vercel.app

<p align="center">
  <img src="docs/screenshots/swipe-phone.png" alt="Tailswipe Swipe mode on a phone: a memecoin card with its Safety Score, price, summary and Skip / Save / Snipe buttons" width="260">
  &nbsp;
  <img src="docs/screenshots/swipe-desktop.png" alt="Tailswipe Swipe mode on desktop: the card stack with a details side panel" width="520">
</p>
<p align="center">
  <img src="docs/screenshots/analyst-desktop.png" alt="Tailswipe Analyst mode: a screener of memecoins and tokenized stocks, ETFs and commodities with market strip, filters and scores" width="790">
</p>

---

## Contents

- [Features](#features)
- [Quick start](#quick-start)
- [Environment variables](#environment-variables)
- [How CoinGecko API is used](#how-coingecko-api-is-used)
- [How Solana is used](#how-solana-is-used)
- [Scores: how they work](#scores-how-they-work)
- [Eligibility and market hours](#eligibility-and-market-hours)
- [Testing](#testing)
- [Architecture](#architecture)
- [Limitations and roadmap](#limitations-and-roadmap)
- [Disclaimer](#disclaimer)
- [Team](#team)

## Features

### Swipe mode

- **Asset classes:** All · Memes · Stocks · ETFs · Commodities · Pre-IPO.
  - All mixes one tokenized-asset card after every three meme cards.
  - 13 issuers today, including xStocks, Ondo Finance, Backpack Securities,
    Securitize, PreStocks, Paxos and Tether.
- **Feeds:**
  - Memes: Trending, Fresh (filtered new pools) and Safer picks. The long
    tail reaches about 200 tokens: the first five pages of each feed are
    warmed in the background, one page at a time.
  - Tokenized assets: Top movers, Most liquid and Newest. Newest means newest
    on Solana: each token's oldest Solana pool date from CoinGecko onchain
    data (e.g. "SPYx, on Solana since Feb 2026").
  - Swipe with touch, mouse or keyboard (← skip, → buy, ↑ details, Space
    pause, S save).
- **Tokenized-asset cards** show:
  - the issuer
  - the underlying (e.g. TSLA)
  - how closely the token tracks the market average
  - Solana liquidity
  - "Market open / closed" for US stocks, with a countdown
- **Plain-English summaries** (≤ 40 words) built from the same data. Built-in
  templates are the default; an optional AI rewrite is used if an Anthropic key
  is set.
- **Local currency:** prices show in ₦ NGN by default. You can switch to any of
  15 currencies (₦ NGN, KES, GHS, R ZAR, ₹ INR, € EUR, £ GBP, BRL, PHP, IDR,
  TRY, MXN, CAD, AUD, $ USD), and your choice is remembered. Conversion uses
  CoinGecko exchange rates.
- **Micro-buys:**
  - $1 / $5 / $10 presets shown in your currency (€0.93 / €4.70 / €9.30), or
    type any amount in your currency ("€1,000", "1.000,50", "₦150,000").
  - Limits are shown inline, never applied silently: $1 minimum, what your
    wallet can spend after fees ("Max: €X"), the largest size under 3% price
    impact (found by bisecting Jupiter quotes), a second tap above $500, and
    $100 maximum on high-risk tokens.
  - Memes default to paying with SOL; tokenized assets default to USDC.
  - A live Jupiter quote shows price impact and fees.
  - The buy is blocked, with "Add SOL" help, if the wallet can't cover the
    amount plus fees.
  - Quick mode works on green tokens only, and the wallet still asks.
- **Asset pages** (`/asset/[id]`) have:
  - an interactive chart (1D/7D/30D/1Y), with a crosshair you can drive by
    pointer, touch or arrow keys, and the market-average line
  - other tokenized versions of the same underlying
  - where it trades
- **Token pages** (`/token/[mint]`) show the chart, every Safety factor and the
  top holders.
- **My Snipes:** your Tailswipe buys with live value and P&L.
- **Side panel (desktop):** Gainers, Newest and Safest rank the whole tab, not
  just the cards in your stack. Each shows the top 50 of every Solana asset in
  the tab (e.g. "Top 50 of 817 tokenized stocks"), with how long ago each
  arrived on Solana and a "See all" link to the full list in Analyst.
- **Check a wallet:** CoinGecko P&L plus a risk check of any wallet's holdings.
- **Blinks:** share any non-red token as a Solana Action. Friends buy $1, $5 or
  $10 from their own wallet, with the same guardrails.

### Analyst mode (`/analyst`)

- **Screener** of about 1,600 assets (memes plus tokenized assets).
  - **Columns:** asset, class, price (local currency and USD), 1h/24h/7d
    change, market cap/FDV, 24h volume, Solana liquidity, holders,
    score + level, issuer, tradable.
  - **Controls:** sortable, filterable (class, score level, issuer, minimum
    liquidity, minimum volume), searchable, and paginated.
  - Filters live in the URL, so a view can be shared.
  - It's a table on desktop and cards on phones.
  - Non-Solana tokens are marked "Not on Solana · view only".
- **Market strip:**
  - global crypto market cap with its 7-day trend
  - 24h volume and BTC dominance
  - DeFi market cap
  - fear & greed
  - tokenized-stock and all-tokenized-asset totals
- **Compare up to 3 assets:**
  - one chart of % change, so different prices share one axis, with a
    keyboard and touch readout
  - a side-by-side table of 14 figures
- **CSV export** of every row matching the filters. The first line is
  `# Data by CoinGecko API — exported <timestamp UTC>`.
- **Category heatmap:** tokenized assets, memecoins or top sectors, sized by
  market cap and coloured by 24h change. It has a table view, and cells open
  the matching screener tab.
- **Watchlist** shared with Swipe:
  - star an asset from anywhere
  - live prices
  - optional sync across devices by signing a message with your wallet (no
    transaction)

### Everywhere

- **"Show the API"** (`</>`): labels every section with the CoinGecko
  endpoints behind it.
- **"Data by CoinGecko API"** attribution on every view that shows CoinGecko
  data.
- **Search** (press `/`) by name, ticker or mint, plus a live ticker of the
  biggest movers.
- **Fast and accessible:**
  - Partial Prerendering
  - axe accessibility checks in the end-to-end suite
  - keyboard support for the deck, charts and heatmap

## Quick start

You need **Node.js 22+**, **pnpm 9** (`corepack enable` installs it) and a
**CoinGecko Pro API key** (any paid plan: Basic, Analyst, Lite or Pro).

```bash
git clone https://github.com/Dvmonchain/tailswipe.git
cd tailswipe
pnpm install
cp .env.example .env.local    # open .env.local and paste your CoinGecko key
pnpm dev                      # http://localhost:3000
```

To check the setup, open <http://localhost:3000/api/health>. It should show
`"coingecko": true`. It only ever returns true/false flags, never key values.

The first visit to a tokenized-asset tab starts a background build of the RWA
universe. The top ~150 assets by volume are ready in about 20 seconds; the rest
fill in over a few minutes.

| Command                    | What it does                                                                                                                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                 | Development server                                                                                                                                                                                       |
| `pnpm build && pnpm start` | Production build                                                                                                                                                                                         |
| `pnpm check`               | Typecheck + lint + unit tests (Vitest)                                                                                                                                                                   |
| `pnpm test:e2e`            | Playwright tests on mobile (375px) and desktop (1440px). Uses responses recorded from the live API and a fake wallet, so no keys or funds are needed. First run: `pnpm exec playwright install chromium` |
| `pnpm test:live`           | **Live check:** drives every data feature of a running app against the real CoinGecko API (34 steps). `BASE_URL=https://… pnpm test:live` checks a deployment                                            |

Deploying to Vercel: see [docs/DEPLOY.md](docs/DEPLOY.md).

## Environment variables

Only `COINGECKO_API_KEY` is required. Keys live only on the server: the browser
talks only to Tailswipe's own API routes, and no key is ever sent to the client
or written to logs.

| Variable                                             | Required?                 | What it does                                                                                                                                                                                                                                                |
| ---------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `COINGECKO_API_KEY`                                  | **Yes**                   | CoinGecko **Pro API** key. All market, onchain, RWA and safety data.                                                                                                                                                                                        |
| `NEXT_PUBLIC_APP_URL`                                | Recommended in production | Public URL, used for share links, Blinks and social previews.                                                                                                                                                                                               |
| `JUPITER_API_KEY`                                    | No                        | Higher Jupiter rate limits. Swaps work without it.                                                                                                                                                                                                          |
| `SOLANA_RPC_URL`                                     | No                        | Private RPC for wallet balances. Defaults to the rate-limited public mainnet RPC.                                                                                                                                                                           |
| `REDIS_URL`                                          | No                        | Shared cache across serverless instances and persistent watchlist sync. Any Redis (`redis://` or `rediss://`), for example Redis Cloud's free tier. If Redis fails, the app switches to memory for 60 seconds instead of slowing down. In-memory otherwise. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | No                        | Alternative to `REDIS_URL` (used only when it is unset); also turns on analytics.                                                                                                                                                                           |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`               | No                        | AI-written summaries. Template summaries otherwise.                                                                                                                                                                                                         |
| `BUY_CHECK_TAKER`                                    | No                        | Public wallet address used as the test buyer when checking whether tokenized assets can be bought (simulation only: nothing is signed or sent). Must hold a little USDC and SOL. Defaults to a large public USDC holder. Not a secret.                      |
| `ADMIN_SECRET`                                       | No                        | Protects `GET /api/admin/rwa/refresh` (forces an RWA rebuild). The route is disabled when unset.                                                                                                                                                            |

## How CoinGecko API is used

CoinGecko is the whole data layer. Every card, score, chart, price, screener
row, market figure and heatmap cell comes from the CoinGecko **Pro API**.

- It is called only from the server (`lib/coingecko/client.ts`), with the
  `x-cg-pro-api-key` header.
- Every response is validated with zod and cached per endpoint in Redis or
  memory.
- Identical calls made at the same time are de-duplicated, and calls retry
  with backoff on 429/5xx.
- Turn on **Show the API** in the app to see which endpoint powers each
  section. The registry behind it is `lib/coingecko/registry.ts`.

**Paid** marks endpoints that need a paid CoinGecko plan. Tailswipe runs on a
Pro/Analyst key, so every one of them is live.

| Endpoint                                                  | Plan | Used for                                                                                                                                         | Cache  |
| --------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| **Onchain (GeckoTerminal), memes**                        |      |                                                                                                                                                  |        |
| `/onchain/networks/solana/trending_pools`                 |      | Trending feed; meme rows in the screener                                                                                                         | 60 s   |
| `/onchain/pools/megafilter?networks=solana`               | Paid | Fresh feed (pools 2–72 h old with real liquidity) and Safer picks (GT score check)                                                               | 60 s   |
| `/onchain/networks/solana/new_pools`                      |      | Fresh feed with "Show risky" on                                                                                                                  | 30 s   |
| `/onchain/networks/solana/tokens/{mint}/info`             |      | Safety inputs: GT score, mint/freeze authority, holders                                                                                          | 10 min |
| `/onchain/networks/solana/tokens/multi/{mints}`           | Paid | Live prices (watchlist, My Snipes); Solana liquidity, decimals and "on Solana since" (oldest top pool, `include=top_pools`) for tokenized assets | 60 s   |
| `/onchain/networks/solana/pools/{pool}`                   |      | Token page: pool stats, locked liquidity                                                                                                         | 60 s   |
| `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` |      | Sparklines, token charts, meme lines in Compare                                                                                                  | 2 min  |
| `/onchain/networks/solana/tokens/{mint}/top_holders`      | Paid | Top holders                                                                                                                                      | 10 min |
| `/onchain/wallets/{address}/pnl?networks=solana`          | Paid | "Check a wallet" P&L                                                                                                                             | 60 s   |
| `/onchain/search/pools?network=solana`                    |      | Search: unknown mints and long-tail tokens, merged with the tokenized-asset index into Memes · Stocks · ETFs · Commodities · Pre-IPO groups      | 60 s   |
| `/onchain/simple/networks/solana/token_price/{SOL}`       |      | SOL price, to turn "$1" into lamports                                                                                                            | 30 s   |
| **Tokenized assets (RWA)**                                |      |                                                                                                                                                  |        |
| `/rwas/markets`                                           |      | Every tokenized stock, ETF and commodity: reference price, market cap, volume                                                                    | 5 min  |
| `/rwas/{id}?tokens=true&tokenized_market_data=true`       |      | Which tokens track an asset, their issuers and Solana mints                                                                                      | 10 min |
| `/rwas/issuers/list`                                      |      | Recognised issuers (Quality Score, filters)                                                                                                      | 10 min |
| `/rwas/{id}/tickers`                                      | Paid | Venue count (Quality Score) and "Where it trades"                                                                                                | 5 min  |
| `/rwas/{id}/market_chart`                                 | Paid | Market-average line on asset charts                                                                                                              | 5 min  |
| `/coins/{id}`                                             |      | Solana mint and decimals for a token                                                                                                             | 10 min |
| `/coins/{id}/market_chart?days=`                          |      | Asset chart (1D/7D/30D/1Y); tokenized lines in Compare                                                                                           | 5 min  |
| `/coins/markets?category=`                                |      | Pre-IPO tokens; heatmap recomputes (below)                                                                                                       | 5 min  |
| `/coins/list/new`                                         | Paid | Newest tab tie-break for tokens with no Solana pool                                                                                              | 30 min |
| **Market context**                                        |      |                                                                                                                                                  |        |
| `/global`                                                 |      | Total market cap, 24h change, volume, BTC dominance, latest fear & greed                                                                         | 5 min  |
| `/global/decentralized_finance_defi`                      |      | DeFi market cap                                                                                                                                  | 5 min  |
| `/global/market_cap_chart?days=7`                         | Paid | 7-day market cap trend line                                                                                                                      | 15 min |
| `/coins/categories`                                       |      | Category heatmap                                                                                                                                 | 10 min |
| `/exchange_rates`                                         |      | USD → local currency                                                                                                                             | 10 min |

**How the data becomes a card or a row:**

1. **Memes** (`lib/feed/pipeline.ts`, `lib/safety/`): pull a page of pools,
   batch `token_info` for their base tokens, score, then summarise.
2. **Tokenized assets** (`lib/rwa/resolver.ts`): this builds the "RWA
   universe", progressively and highest volume first, refreshed every 6 h:
   - `/rwas/markets` (5 pages)
   - `/rwas/{id}?tokens=true` for each asset (token → issuer → Solana mint)
   - `tokens/multi` (with `include=top_pools`) for Solana liquidity and the
     date each token arrived on Solana
   - `/rwas/{id}/tickers` for venues
   - a Jupiter $1 quote to check each token can be bought
   - It is paced well inside the plan's rate limit, and user requests always
     go first.
3. **Analyst screener** (`lib/assets/screener.ts`): memes and tokenized assets
   are normalised into one `AssetRow`, then filtered, sorted and paged by one
   pure function (`lib/assets/query.ts`). On a warm cache this costs no extra
   CoinGecko calls.
4. **Heatmap data check:** CoinGecko's category 24h figure jumps when coins
   join or leave a category. Seen live: "Tokenized Assets +131%" while its top
   250 coins moved +0.5%. Any category figure above 25% is recomputed from its
   coins (market-cap weighted) and marked "(from its coins)".

Server-side caches are shared by every user, so CoinGecko usage doesn't grow
with traffic. A 429 shows a "cooling down" state instead of failing. A refused
key (401/403) is logged on the server and shown as an error, never a silent
downgrade.

## How Solana is used

- **Wallets:**
  - Solana wallet-adapter with Wallet Standard discovery: Phantom first, plus
    Solflare, Backpack and others.
  - Mobile Wallet Adapter on Android.
  - Deep links into Phantom's and Solflare's in-app browsers on iOS.
  - The wallet code loads lazily.
- **Swaps:**
  1. Jupiter Swap API V2 `GET /order` returns a quote. With the user's address
     it also returns an unsigned v0 transaction.
  2. The user signs in their wallet.
  3. `POST /execute` lands the transaction on mainnet.
  4. The app shows the confirmed signature with a Solscan link and adds the buy
     to My Snipes.
  - Tokenized assets can fill through Jupiter pools or through JupiterZ market
    makers (RFQ), which the app labels "Jupiter · RFQ".
- **Guardrails, enforced on the server:**
  - Buys only, paying with SOL or USDC.
  - Every input is validated with zod.
  - High-risk tokens are capped at $100; Blinks at $100.
  - Signed transactions are checked before they're forwarded.
  - The SOL balance must cover amount + fees + a small reserve.
  - Red tokens need an extra confirmation and can't be shared as Blinks.
- **Blinks (Solana Actions):** `/api/actions/buy/{mint}` and `/actions.json`.
  - Uses Jupiter `GET /swap/v2/build`.
  - The server assembles a v0 transaction where the user is the only signer,
    and simulates it before the wallet prompts.
- **Buyability check for tokenized assets** (`lib/rwa/buyStatus.ts`,
  `lib/rwa/tradable.ts`), cached 30 minutes per token:
  1. Read the mint account (`getAccountInfo`, jsonParsed): Token-2022
     extensions such as frozen-by-default (KYC), transfer hook, paused, scaled
     UI amount (xStocks) and transfer fee.
  2. Jupiter `GET /order` for $1 of USDC with a funded test wallet as taker,
     so Jupiter builds the real transaction.
  3. `simulateTransaction` on that transaction (`sigVerify: false`,
     `replaceRecentBlockhash: true`). Nothing is signed or sent.
  4. Jupiter `GET /order` for about $1 of SOL, to know whether SOL also works.
  - Result: **buyable** (route + passing simulation), **restricted** (the
    issuer's rules block it: frozen accounts, transfer hook, allowlist, paused),
    **no market** (no Jupiter route), or **not on Solana** (Analyst only,
    "View only"). Raw failures are logged; people see a plain-English reason.
  - SOL is a second way to pay, not a requirement: Jupiter refuses SOL for
    every Ondo token ("Only USDC is available for swapping with Ondo tokens")
    although their USDC buys simulate fine.
  - With a wallet connected, the buy sheet builds the user's own transaction
    and simulates it again before Confirm is enabled.
  - Restricted tokens link to the issuer's official site from CoinGecko's
    coin data (`/coins/{id}` → `links.homepage`), never a guessed URL.
  - Real samples behind the unit tests: `docs/samples/buy_check_samples.json`.
- **Real buys on mainnet**, made from Phantom through Tailswipe on
  8 Dec 2026 (routed by Jupiter Swap V2):
  - TSLAx (Tesla xStock), 0.00278992 TSLAx:
    [`59fUz834…dref5p`](https://solscan.io/tx/59fUz834k1pkGS81itXmt1ovuqpj39mDtedvgrgNiFLjr7tr5cyEiVvSbFsWdTEnje3Cw8TRULhdNxWdyWdref5p)
  - SPCX (SpaceX, Backpack Securities), 0.007598 SPCX:
    [`ny7gEjTX…hkEKj`](https://solscan.io/tx/ny7gEjTXDH9czTgykkycmnwWLojgByguPQsrYMzmCUTwjLQxMYvMj3nxQvV7Q2qdhLmsvVW7KLR9EJ3rD3hkEKj)
  - XAUT0 (Tether Gold, a commodity), $2 → 0.000484 XAUT0, gasless (Jupiter
    paid the network fee):
    [`3nRYA1vN…mAHvz`](https://solscan.io/tx/3nRYA1vN7Vgr1EZSbgca7FGqHtMrKiYX6eMjn27xUVeB4eyhVcftrXs7iP2R6JUWVFWbvPD9db74Swbmv2rmAHvz)
- **Watchlist sync:** the wallet signs a message (Ed25519, no transaction)
  that binds the wallet, a timestamp and a SHA-256 hash of the list. The server
  verifies it with Node's built-in crypto before saving.
- **Tailswipe never holds funds or keys.** Every transaction is approved in the
  user's wallet.

## Scores: how they work

All weights and thresholds are in code and shown in the app (How it works, and
the breakdown on every asset).

**Safety Score v1, for memes (0–100)** (`lib/safety/config.ts`):

| Factor                    | Weight |
| ------------------------- | ------ |
| GeckoTerminal score       | 30%    |
| Liquidity                 | 20%    |
| Pool age                  | 15%    |
| Holders and concentration | 15%    |
| Buy/sell health           | 10%    |
| Volatility                | 10%    |

- **Hard flags** cap the score at 30: honeypot pattern, freeze or mint
  authority, very low liquidity.
- Missing data lowers confidence, and a low-confidence token can't be green.

**Asset Quality Score, for tokenized assets (0–100)** (`lib/safety/rwa.ts`):

| Factor                            | Weight | Source                                                                         |
| --------------------------------- | ------ | ------------------------------------------------------------------------------ |
| Issuer recognised                 | 25%    | `/rwas/issuers/list`                                                           |
| Solana liquidity depth            | 25%    | `tokens/multi` `total_reserve_in_usd`                                          |
| Price tracking vs. market average | 20%    | Solana price vs. `/rwas` reference price; over 2% is a warning, over 5% is red |
| 24h volume on Solana              | 15%    | `tokens/multi`                                                                 |
| Venue diversity                   | 10%    | `/rwas/{id}/tickers`                                                           |
| Holders                           | 5%     | `token_info`                                                                   |

- "Market average" is CoinGecko's average across tokenized versions of the
  asset. The app never calls it "the underlying price".
- Unknown factors share their weight out among the known ones.
- **Thin markets can't be green:** known Solana liquidity under $50K caps the
  score at 69 (yellow), and 24h volume under $10K adds a "Low trading
  activity" warning. Tokens filled by Jupiter's market makers (RFQ) have
  unknown pool liquidity, so these rules don't apply to them.
- **Hard red:** no Solana liquidity at all (no pool _and_ no Jupiter route),
  tracking off by more than 5%, or an unknown issuer. A token with no pool
  but a working Jupiter route (often an issuer's RFQ market maker) is not
  hard red: its liquidity counts as unknown.
- Mint and freeze authority are shown as information only. They're normal for
  regulated tokenized stocks.

## Eligibility and market hours

- A notice on tokenized-asset cards, asset pages and every tokenized buy sheet
  says: "Tokenized stocks may
  not be available in your country (e.g. not for US persons). Check the
  issuer's terms." Every tokenized buy sheet also says: "Issuer terms apply;
  some tokenized assets aren't available in every country (e.g. US persons)."
- Each tokenized asset says exactly what it is, per class: "A token issued by
  Tether that tracks gold — not physical gold itself." / "A token issued by
  xStocks that tracks Tesla shares — not the shares themselves." Commodities
  are never called shares.
- Buys of tokenized assets are blocked when Jupiter's price impact is above 3%.
- US stock tokens show NYSE hours: 09:30–16:00 New York time on weekdays, with
  2026–2027 holidays and early closes from a static calendar.
  - When the market is closed, cards say the token trades 24/7 but its price
    may drift until the market reopens.
  - If no route is available then, buying is paused.

## Testing

| Suite            | What it covers                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`     | Strict typecheck, lint, 341 unit tests: scores, asset routing (resolveAsset), search ranking, display names, feeds, ticker rules, RWA buyability (from real simulation samples), screener query, compare maths, CSV, treemap, heatmap recompute, watchlist merge and signature check, market hours                                                                                                    |
| `pnpm test:e2e`  | 122 Playwright tests at 375px and 1440px. Search (grouped results, address errors, rotating placeholder); tokenized assets always open their asset page; swipe and buy flow with a fake Wallet Standard wallet; RWA cards and market hours; Analyst flow (Stocks → green only → sort by volume → open detail → chart readout); compare, CSV, heatmap; watchlist; axe accessibility on every main page |
| `pnpm test:live` | 34 live steps against the real CoinGecko API through the running app: all 6 Swipe feeds, token and asset pages and charts, holders, prices, wallet PnL, search, rates, screener filters and sort, market strip, heatmap, compare and CSV                                                                                                                                                              |

## Architecture

- **Framework:** Next.js 16 App Router with Partial Prerendering; TypeScript
  strict.
- **UI:** Tailwind 4, shadcn/ui, Framer Motion.
- **Data and validation:** TanStack Query, zod.
- **Security:** CSP and security headers, per-IP rate limits, and one error
  shape `{ error: { code, message } }`. Analytics are anonymous counters only.

```mermaid
flowchart LR
  subgraph Browser
    UI["Swipe and Analyst UI<br/>React, TanStack Query"]
    WAL["Your wallet<br/>Phantom, Solflare, Backpack (Wallet Standard)"]
    LS[("localStorage<br/>settings, watchlist, snipes")]
  end

  subgraph Server["Next.js route handlers (Vercel)"]
    API["/api/* routes<br/>zod, per-IP rate limit"]
    FEED["Feeds and screener<br/>memes + tokenized assets"]
    SCORE["Safety Score and<br/>Asset Quality Score"]
    BUY["$1 buy check<br/>Jupiter order + simulation"]
    CGC["CoinGecko client<br/>cache, dedupe, retry"]
    CACHE[("Cache<br/>in-memory, or Redis")]
  end

  CG[("CoinGecko Pro API<br/>onchain, coins, categories, rates")]
  JUP[("Jupiter Swap API")]
  RPC[("Solana RPC")]
  SOL[("Solana mainnet")]

  UI -->|fetch| API
  API --> FEED --> CGC --> CG
  FEED --> SCORE
  FEED --> BUY
  BUY --> JUP
  BUY -->|mint facts, simulate| RPC
  CGC <--> CACHE
  BUY <--> CACHE
  API -->|"/swap/order, /swap/execute"| JUP
  UI -->|sign| WAL
  JUP --> SOL
  UI <--> LS
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), the decision log
[docs/DECISIONS.md](docs/DECISIONS.md), and real API responses in
[docs/samples/](docs/samples/).

```
app/              pages + API routes (feed, assets, asset, compare, export.csv,
                  market/overview, market/heatmap, watchlist, swap, token, wallet, actions)
components/       swipe deck, buy sheet, analyst (screener, market strip, compare,
                  heatmap), asset and token pages, wallet UI
lib/coingecko/    Pro API client, schemas, endpoint registry
lib/rwa/          RWA universe resolver, feeds, asset detail, market hours
lib/assets/       normalised AssetRow, screener query, memes → rows
lib/safety/       Safety Score v1 and Asset Quality Score (config + tests)
lib/market/       market strip, category heatmap, treemap layout
lib/compare/ lib/export/ lib/watchlist/ lib/swap/ lib/jupiter/ lib/solana/ lib/blinks/
e2e/              Playwright tests and fixtures recorded from the live API
scripts/          live-check.mjs, probe-endpoints.mjs
```

## Limitations and roadmap

**Limitations today**

- **One server's memory by default.** Without Redis, each server keeps
  its own cache. A brand-new server (for example a fresh Vercel instance) needs
  a minute or two to build the tokenized-asset list and run the $1 buy checks.
  Until then, assets show "Checking…" (buying still works).
- **The buy check uses a reference wallet.** It simulates a $1 buy from a
  public wallet. Your own wallet is checked again (simulated, nothing sent)
  right before you sign, because issuers can treat wallets differently.
- **Tokenized assets aren't for everyone.** Some issuers exclude US persons and
  other countries. Tailswipe shows the issuer's terms but can't check your
  eligibility.
- **Summaries are templates** written from the data, unless an Anthropic key is
  set.
- **Without a Jupiter key**, quotes and buy checks share Jupiter's keyless rate
  limit, so checks run slowly (about one every 2 seconds).
- **Holder counts and some metadata** are missing for very new tokens; the
  scores mark lower confidence when data is missing.

**Roadmap**

1. **Nigeria first:** naira prices, small default amounts and plain-English
   cards for first-time buyers.
2. **Then Africa:** Kenya, Ghana and South Africa (KES, GHS and ZAR are already
   supported).
3. **Then other emerging markets:** India, Brazil, the Philippines, Indonesia,
   Turkey and Mexico.
4. **Ajo-style group buys:** friends pool small amounts into one basket, the
   way a savings circle (ajo / esusu) works, with every buy still approved in
   each person's own wallet.
5. **Alerts:** price and score-change alerts for your watchlist, so a token
   turning red reaches you before you open the app.

## Disclaimer

Not financial advice. Crypto and tokenized assets are high risk, and tokenized
stocks and commodities are not the underlying assets themselves.

- Red (high-risk) tokens are hidden by default and need an extra confirmation
  to buy.
- Tokenized assets may not be available in your country. Check the issuer's
  terms.
- Every buy is approved in your own wallet. Tailswipe never holds your funds or
  keys.

## Team

- [@DvmOnChain](https://x.com/DvmOnChain) · Lagos, Nigeria

## Data attribution

Market, onchain and tokenized-asset data:
[CoinGecko API](https://www.coingecko.com/en/api). Swaps routed by
[Jupiter](https://jup.ag).

## License

[MIT](LICENSE)
