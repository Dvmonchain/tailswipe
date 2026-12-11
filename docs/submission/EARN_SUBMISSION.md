# Superteam Earn submission text

Paste into the Earn submission form. Fill in the `<…>` links. Keep it as is
unless the form's fields differ.

---

**Project name:** Tailswipe

**One-liner:** Swipe the long tail of Solana, from memecoins to tokenized
stocks, ETFs and commodities. Every asset becomes a card with a plain-English
summary, a transparent score from CoinGecko data, local-currency prices and $1
buys via Jupiter. An Analyst mode adds a screener, compare, CSV export and a
category heatmap.

**Links**

- Live app: https://tailswipe.vercel.app
- Demo video (under 3 min): `<YouTube / Loom link>`
- GitHub: https://github.com/Dvmonchain/tailswipe
- X post: `<post URL>`

**What it does**

Tailswipe turns the Solana long tail into a swipeable feed, plus a screener
for people who want the numbers.

- **Swipe mode:** memes, plus tokenized stocks, ETFs, commodities and pre-IPO
  tokens from 13 issuers (xStocks, Ondo, Backpack, Securitize, Paxos…).
  - Each card has a ≤40-word summary, a green / yellow / red score with its
    reasons, and prices in 15 currencies (including NGN, KES and INR).
    Memes get a Safety Score; tokenized assets get an Asset Quality Score.
  - Swipe left to skip, up for the full breakdown, and right to micro-buy
    ($1 default, $100 cap) through Jupiter. The user approves every buy in
    their own wallet.
  - Tokenized stocks show the issuer, how closely the token tracks the
    market average, Solana liquidity and US market hours, with an
    eligibility notice.
- **Analyst mode:** a screener of about 1,450 Solana assets across classes.
  - Price, 1h/24h/7d change, market cap/FDV, volume, Solana liquidity,
    holders, score, issuer and tradable status. It can be sorted, filtered,
    searched and paged.
  - A market strip: global and DeFi market cap, the 7-day trend, fear &
    greed, and tokenized-stock totals.
  - Compare up to 3 assets on one % scale.
  - CSV export credited to CoinGecko.
  - A category heatmap.
- **Also:** asset and token pages with interactive charts, a watchlist shared
  across both modes (with optional wallet-signed sync), My Snipes, a wallet
  checker (CoinGecko PnL + risk), and Blinks so a token can be bought from a
  post on X.

**How the CoinGecko API is used**

CoinGecko's **Pro API** is the whole data layer. It's called server-side with
zod validation and caching per endpoint, and every feature runs on live data.
Tailswipe uses 25 endpoints:

- **Onchain (memes):** trending pools, new pools, pools megafilter, token
  info, tokens multi, pool detail, OHLCV, top holders, wallet PnL, search,
  and simple token price.
- **Tokenized assets:** `/rwas/markets`, `/rwas/{id}` (tokens → issuers →
  Solana mints), `/rwas/issuers/list`, `/rwas/{id}/tickers`,
  `/rwas/{id}/market_chart`, `/coins/{id}`, `/coins/{id}/market_chart`,
  `/coins/markets`, `/coins/list/new`.
- **Market context:** `/global`, `/global/decentralized_finance_defi`,
  `/global/market_cap_chart`, `/coins/categories`, `/exchange_rates`.

Both scores are computed entirely from this data, with every weight published
in the app and README. A "Show the API" toggle labels each section with the
endpoints behind it, and "Data by CoinGecko API" appears on every view.

While building the heatmap we found CoinGecko's category 24h figure can jump
when coins join a category ("Tokenized Assets +131%" while its coins moved
+0.5%). Tailswipe recomputes those figures from the coins themselves.

**How Solana is used**

- **Wallets:** wallet-adapter with Wallet Standard (Phantom first), Mobile
  Wallet Adapter on Android, and deep links for iOS in-app browsers.
- **Swaps:** Jupiter Swap API V2 (`/order` → the user signs → `/execute`) on
  mainnet, including RFQ fills for tokenized stocks. Guardrails are enforced
  on the server: buy-only, $100 cap, SOL balance + fee check, zod
  validation, extra confirmation for red tokens, and a market-hours lock.
- **Blinks:** Solana Actions built on Jupiter `/build`. The user is the only
  signer, and every transaction is simulated first.
- **Watchlist sync:** an Ed25519 signed message, with no transaction.

**Why it matters**

The long tail is where new users get hurt, and tokenized stocks are a new and
confusing part of it. Tailswipe makes risk and quality readable in plain
language and local currency, keeps buys small and wallet-approved, and gives
power users a real screener.

**Quality**

- 341 unit tests; 122 Playwright e2e tests at 375px and 1440px with axe
  accessibility checks.
- A live check that drives every feature against the real CoinGecko API
  (34/34 passing).
- CSP and security headers; no secrets in the client; production build
  passes.

**Team:** [@DvmOnChain](https://x.com/DvmOnChain) (solo builder, Lagos, Nigeria)
