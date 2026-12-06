# Decisions log

Judgment calls made during the build, newest last. Each entry says what was
decided and why.

## 2026-12-06 — Phase 0

**D1. Scaffold: Next.js 16.5 + React 19.3 + Tailwind 4.3 (create-next-app defaults).**
The latest stable release. Next 16 ships breaking changes and bundles its own
docs in `node_modules/next/dist/docs/`, so we read those before using any API.

**D2. Jupiter: Swap API V2 `/order` + `/execute`, with `maxSupportedTransactionVersion=0`.**
Verified against developers.jup.ag. V2 can return "v1" transactions, which
only `@solana/kit` v8+ can sign. Wallet adapters sign v0 today, so we pin v0
(it's also Jupiter's default). Keyless access is 0.5 RPS on `/order` and
20 RPS on `/execute`, enough for a demo. A free key raises it.

**D3. Jupiter signing is partial.**
JupiterZ (RFQ) routes need a market-maker signature that Jupiter adds at
`/execute`, so the client must not assume it holds the only signature. Wallet
adapter's `signTransaction` only adds the user's signature, which is what we
want.

**D4. CoinGecko batch market data.**
The cross-network `/onchain/tokens/multi` is Enterprise-only. We will use the
per-network `/onchain/networks/solana/tokens/multi/{addresses}` if the Analyst
key allows it (checked by the Phase 0 probe). Otherwise the pool list already
carries price, volume and liquidity, and we skip the batch call.

**D5. No batch endpoint for token *info* (safety fields).**
`/tokens/{address}/info` takes one address per call. We cap concurrency, cache
results for 10 minutes in a shared cache, and enrich only one page (~20 cards)
at a time. At Analyst limits, this is comfortably within budget.

**D6. `is_honeypot` can be `true | false | "unknown"` (boolean or string).**
The spec assumed the string `"yes"`. The schema accepts booleans,
`"yes"`/`"no"` and `"unknown"`, and the safety engine normalizes them.
`mint_authority`/`freeze_authority` are `"yes"`/`"no"` strings or null.

**D7. Megafilter `checks=no_honeypot` is not supported on Solana.**
"Safer picks" uses `good_gt_score` (GT score ≥ 75) plus liquidity, volume and
age floors, and our own safety engine filters again afterwards.

**D8. CoinGecko client: thin typed fetch wrapper, not `@coingecko/coingecko-typescript`.**
Pending the package check. We need custom caching, de-duplication, retry and
rate-limit-header logging around every call, plus zod validation of each
response, and a thin wrapper keeps that in one place.

**D9. Phase 0 probe results (Analyst key, 2026-12-06): all 11 endpoints return 200.**
Including `/networks/solana/tokens/multi/{addresses}` (this resolves D4: we use
it), `/tokens/{mint}/top_holders` and `/wallets/{addr}/pnl`. Samples are in
`docs/samples/`.
- `is_honeypot` came back as `"unknown"` on a live Solana token, as expected
  (D6). So on Solana the honeypot hard flag rarely fires, and the
  "zero sells, >20 buys" heuristic matters more.
- `mint_authority`/`freeze_authority` are `"yes"`/`"no"` strings.
- `holders.distribution_percentage.top_10` is a string percentage; parse it to
  a number.
- Pool `transactions.h24` also includes `buyers`, `sellers`, `unique_traders`.
- Simple token price returns strings with up to 30 decimals; parse to a number.
- No rate-limit headers appeared on any response, so we log them if they show
  up and otherwise rely on 429 + `retry-after`.
- Cold calls take 0.4–4 s, so the shared cache matters for UX, not just quota.

**D10. `@solana/web3.js` pinned to 1.99.x, not the new 3.x.**
`pnpm add` installed web3.js 3.2.1 (now `latest`), but the newest wallet
adapter (`@solana/wallet-adapter-react` 0.15.40) declares a peer dependency on
`@solana/web3.js ^1.99.0`. The spec says to use "whatever the adapter currently
requires", so we pin 1.99.0. Swaps are v0 transactions (D2), which v1 signs fine.

**D11. Currency coverage.**
CoinGecko `/exchange_rates` covers all 15 required fiat currencies (and ~70
more, including UGX, XOF, EGP, ZMW), so we need no second FX source.

**D12. Feed exclusions use mint *and* symbol.**
We keep a mint denylist for majors/stables/LSTs, plus a symbol backstop
(USDC, SOL, …). Copycat "USDC" tokens on fresh pools are impersonation scams,
so hiding them is the safe default.
