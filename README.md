# Tailswipe

**Swipe the long tail of Solana.** Tailswipe turns trending and brand-new Solana
tokens into swipeable cards. Each card shows a plain-English summary, a
transparent green / yellow / red **Safety Score** built from CoinGecko onchain
data, and prices in your local currency.

- **Swipe left** to skip.
- **Swipe right** to micro-buy ($1 by default) through Jupiter. You approve
  every buy in your own wallet.
- **Swipe up** for the full breakdown: chart, holder distribution, and every
  score factor with its weight.

Built for the **Long Tail Solana Hackathon** (CoinGecko API × Superteam),
Consumer Apps track.

> Not financial advice. Long-tail tokens are high risk. Red (high-risk) tokens
> are hidden by default and need an extra confirmation to buy.

**Live demo:** `<your Vercel URL>` · **Demo video:** `<video link>`

---

## Features

- **Three feeds:** Trending, Fresh (new pools, filtered) and Safer picks.
  Swipe with touch, mouse or keyboard (← skip, → buy, ↑ details, Space pause).
- **Safety Score v1 (0–100):** six weighted factors (GeckoTerminal score 30%,
  liquidity 20%, age 15%, holders and concentration 15%, buy/sell health 10%,
  volatility 10%).
  - **Hard flags** (honeypot pattern, freeze or mint authority, very low
    liquidity) cap the score at 30.
  - **Missing data** lowers confidence, and a low-confidence token can't be
    green.
  - Every factor and threshold is shown in the app ("How it works", and the
    breakdown on each token).
- **Plain-English summaries** (≤ 40 words) built from the same data. Optional
  AI rewrite if an Anthropic key is set; the built-in template is the default.
- **Local currency:** 15 currencies, auto-detected (₦ NGN, KES, GHS, R ZAR, ₹ INR,
  € EUR, £ GBP, BRL, PHP, IDR, TRY, MXN, CAD, AUD, $ USD), converted with
  CoinGecko exchange rates.
- **Micro-buys:**
  - $1 / $5 / $10 presets, capped at $100. Pay with SOL or USDC.
  - Live quote showing price impact and fees.
  - The buy is blocked, with "Add SOL" help, if the wallet can't cover the
    amount plus fees.
  - Quick mode (green tokens only; the wallet still asks).
- **My Snipes:** your Tailswipe buys with live value and P&L. **Check a
  wallet:** CoinGecko PnL plus a risk check of any wallet's holdings.
- **Blinks:** swipe up on a card (or open a token page) and tap Share to get a
  Blink link (a Solana Action). Friends open it, connect their own wallet and
  buy $1, $5 or $10, with the same guardrails. Red tokens can't be shared as
  Blinks. Buy buttons inside an X post need the app deployed and registered
  with Dialect (see below).
- **Landing page "news broadcast":** How it works is explained on the home
  page as a scroll-driven live show, with a Shield Score box and a green/yellow
  safety ticker. An animated WebGL ocean-sunset footer closes the page.
- **"Show the API"** toggle: labels every section with the CoinGecko endpoint
  that powers it.
- **Search and live ticker:** search any token by name or paste a mint address
  (press `/`), plus a live ticker of the feed's biggest movers.
- **Watchlist and streaks:** star a card (or press `S`) to track it without
  buying, with the move since you saved it. A daily streak counts tokens judged
  and risky tokens dodged (this browser only).
- **Subscript prices:** tiny prices are shown as `$0.0₄123` (four zeros after
  the point), not `$0.0000123`.
- **Fast and accessible:** Lighthouse mobile scores 98–100 on every page, with
  axe accessibility checks in the e2e suite.

## Quick start

Requirements: **Node.js 22+** and **pnpm 9** (`corepack enable` installs pnpm).

```bash
git clone <repo-url> tailswipe
cd tailswipe
pnpm install
cp .env.example .env.local    # then add your CoinGecko key (see below)
pnpm dev                      # http://localhost:3000
```

Check the setup: open <http://localhost:3000/api/health>. It should show
`"coingecko": true`. It only ever returns true/false flags, never key values.

Other commands:

| Command | What it does |
|---|---|
| `pnpm build && pnpm start` | Production build |
| `pnpm check` | Typecheck + lint + unit tests (Vitest) |
| `pnpm test:e2e` | Playwright tests (mobile + desktop, mocked APIs and a fake wallet; no keys or funds needed). First run: `pnpm exec playwright install chromium` |

Deploying to Vercel: see [docs/DEPLOY.md](docs/DEPLOY.md).

## Environment variables (`.env.example`)

Only `COINGECKO_API_KEY` is required. Everything else is optional, and the app
works fully without it.

```bash
# Required
COINGECKO_API_KEY=                 # CoinGecko Pro API key (all market + safety data)

# Optional (app degrades gracefully without them)
JUPITER_API_KEY=                   # higher Jupiter rate limits; swaps work keyless
ANTHROPIC_API_KEY=                 # AI-written summaries; template summaries otherwise
ANTHROPIC_MODEL=claude-haiku-5-5
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com   # private RPC recommended in production
UPSTASH_REDIS_REST_URL=            # shared cache + persistent analytics; in-memory otherwise
UPSTASH_REDIS_REST_TOKEN=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Keys live only on the server. The browser talks only to Tailswipe's own API
routes, and no key is ever sent to the client or written to logs.

## How CoinGecko API is used

CoinGecko is the app's data layer. Every card, score, chart and price comes
from the CoinGecko Pro API (onchain / GeckoTerminal endpoints). It is called
only from the server, cached per endpoint, and credited with "Data by CoinGecko
API" wherever its data appears. Turn on **Show the API** in the app to see which
endpoint powers each section.

| Endpoint | Used for | Cache |
|---|---|---|
| `/onchain/networks/solana/trending_pools` | Trending feed | 60 s |
| `/onchain/pools/megafilter?networks=solana` | Fresh feed (filtered new pools) and Safer picks | 60 s |
| `/onchain/networks/solana/new_pools` | Fresh feed with "Show risky" on | 30 s |
| `/onchain/networks/solana/tokens/{mint}/info` | Safety inputs: GeckoTerminal score, mint/freeze authority, holder count and distribution | 10 min |
| `/onchain/networks/solana/pools/{pool}` | Token page: pool stats, locked liquidity | 60 s |
| `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}` | Card sparkline and price chart | 2 min |
| `/onchain/networks/solana/tokens/{mint}/top_holders` | Top holders on the token page | 10 min |
| `/onchain/networks/solana/tokens/multi/{mints}` | Live prices for My Snipes and the Watchlist; a token's top pool | 60 s |
| `/onchain/wallets/{address}/pnl?networks=solana` | "Check a wallet" P&L | 60 s |
| `/onchain/search/pools?network=solana` | Search by token name or symbol | 60 s |
| `/onchain/simple/networks/solana/token_price/{SOL}` | SOL price, to turn "$1" into lamports | 30 s |
| `/exchange_rates` | USD → local currency | 10 min |

How the data becomes a card (`lib/feed/pipeline.ts`, `lib/safety/`):

1. **Get the pools:** pull a page of pools from the chosen feed.
2. **Enrich:** batch `token_info` for the pool's base tokens.
3. **Score:** compute the Safety Score from the pool and token data. All
   thresholds are in `lib/safety/config.ts`.
4. **Summarise:** write the plain-English summary from the same numbers.

Cards are cached server-side, so many users share one set of CoinGecko calls.
Rate limits (HTTP 429) back off automatically, and the UI shows a "cooling down"
state instead of failing.

## How Solana is used

- **Wallets:**
  - Solana wallet-adapter with Wallet Standard discovery: Phantom first, plus
    Solflare, Backpack and others.
  - Mobile Wallet Adapter on Android.
  - Deep links that open Tailswipe inside Phantom's or Solflare's in-app
    browser on iOS.
  - The wallet code loads lazily so pages stay fast.
- **Swaps (in the app):**
  1. Jupiter Swap API V2 `GET /order` returns a quote. With the user's address,
     it also returns an unsigned v0 transaction.
  2. The user signs in their wallet.
  3. `POST /execute` lands it on mainnet.
  4. The app shows the confirmed signature with a Solscan link and adds the buy
     to My Snipes.
  - Works keyless; `JUPITER_API_KEY` raises rate limits.
- **Guardrails (enforced on the server, not only in the UI):**
  - Only buys, paying with SOL or USDC.
  - Every input is validated with zod, including mint and wallet addresses.
  - Amounts are capped at $100.
  - Signed transactions are checked before they're forwarded.
  - SOL balance must cover amount + fees + a small reserve. Balances come
    through the server's RPC, never the browser.
- **Blinks (Solana Actions):** `/api/actions/buy/{mint}` and `/actions.json`.
  - A Blink's wallet sends the transaction itself, so these swaps use Jupiter's
    `GET /swap/v2/build`.
  - The server assembles a v0 transaction where the user is the only signer,
    and simulates it to size compute and catch failures before the wallet
    prompts.
- **Tailswipe never holds funds or keys.** Every transaction is approved in the
  user's wallet.

## Architecture

- **Framework:** Next.js 16 App Router with Partial Prerendering.
- **UI:** TypeScript strict, Tailwind 4, shadcn/ui, Framer Motion.
- **Data and validation:** TanStack Query, zod.
- **First paint:** `/swipe` and token pages stream their first data into the
  HTML.
- **Security:** CSP and security headers. Per-IP rate limits. Error shape
  `{ error: { code, message } }`. Anonymous analytics: event counters only, no
  IDs.

More: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the decision log
[docs/DECISIONS.md](docs/DECISIONS.md). Sample API responses are in
[docs/samples/](docs/samples/).

```
app/            pages + API routes (feed, swap, token, wallet, actions, events…)
components/     swipe deck, buy sheet, token page, wallet UI
lib/coingecko/  API client, schemas, endpoint registry
lib/safety/     Safety Score v1 (config + scoring + tests)
lib/feed/       feed pipeline and caching
lib/swap/ lib/jupiter/ lib/solana/ lib/blinks/
e2e/            Playwright tests (fake Wallet Standard wallet, mocked APIs)
```

## Data attribution

Market and onchain data: [CoinGecko API](https://www.coingecko.com/en/api).
Swaps routed by [Jupiter](https://jup.ag).
