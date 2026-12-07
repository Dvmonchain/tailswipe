# Superteam Earn submission text

Paste into the Earn submission form. Fill in the `<…>` links. Keep it as is
unless the form's fields differ.

---

**Project name:** Tailswipe

**One-liner:** Swipe the long tail of Solana: every trending and new token as a
card, with a plain-English summary, a transparent safety score from CoinGecko
onchain data, local-currency prices and $1 micro-buys via Jupiter.

**Links**
- Live app: `<Vercel URL>`
- Demo video (under 3 min): `<YouTube / Loom link>`
- GitHub: `<repo URL>`
- X post: `<post URL>`

**What it does**

Tailswipe turns the Solana long tail into a TikTok/Tinder-style feed.

- **Cards:** each one shows a ≤40-word plain-English summary, a green / yellow /
  red Safety Score (0–100) with its reasons, and prices in the user's currency
  (15 currencies, including NGN, KES and INR).
- **Swipes:** left skips, up opens the full breakdown (chart, holder
  distribution, every factor with its weight), and right micro-buys ($1 default,
  $100 cap) through Jupiter Swap API V2. The user approves every buy in their
  own wallet.
- **Other features:** My Snipes, a wallet checker (CoinGecko PnL + risk), and
  Blinks so tokens can be bought from a post on X, search, a live ticker, and a
  watchlist with daily streaks.

**How the CoinGecko API is used**

CoinGecko is the whole data layer, called server-side with per-endpoint
caching. There are 12 onchain endpoints:
- **Feeds:** trending_pools, new_pools and pools/megafilter.
- **Safety inputs:** token info (GT score, mint/freeze authority, holders and
  distribution) and pool detail.
- **Charts:** OHLCV.
- **Token page and wallet:** top holders, tokens/multi (live prices), and
  wallet PnL.
- **Search:** search/pools (find any token by name or symbol).
- **Prices:** onchain simple price (SOL→lamports) and exchange_rates (local
  currency).

The Safety Score is computed entirely from this data, with every threshold
published in the app. A "Show the API" toggle labels each part of the screen
with the endpoint powering it, and "Data by CoinGecko API" appears wherever its
data is shown.

**How Solana is used**
- **Wallets:** wallet-adapter with Wallet Standard (Phantom first), Mobile
  Wallet Adapter on Android, and deep links for iOS in-app browsers.
- **Swaps:** Jupiter Swap API V2 (`/order` → user signs → `/execute`) on
  mainnet, with server-enforced guardrails: buy-only, $100 cap, SOL balance +
  fee check, zod validation, extra confirmation for red tokens.
- **Blinks:** Solana Actions built on Jupiter `/build`. The user is the sole
  signer, and every transaction is simulated before the wallet prompts.

**Why it matters**

Long-tail tokens are where new users get hurt. Tailswipe makes risk legible in
plain language and local currency, and keeps buys small and wallet-approved.

**Quality**
- 118 unit tests and 31 Playwright e2e tests (mobile + desktop, fake wallet,
  axe accessibility).
- Lighthouse mobile 99–100 on every page.
- CSP and security headers; no secrets in the client.
- Works end to end with only a CoinGecko key.

**Team:** `<name(s), X handles>`
