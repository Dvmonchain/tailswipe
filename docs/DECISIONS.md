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

**D5. No batch endpoint for token _info_ (safety fields).**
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

**D12. Feed exclusions use mint _and_ symbol.**
We keep a mint denylist for majors/stables/LSTs, plus a symbol backstop
(USDC, SOL, …). Copycat "USDC" tokens on fresh pools are impersonation scams,
so hiding them is the safe default.

## 2026-12-06 — Phase 1

**D13. "Fresh" tab = megafilter (2–72h old, ≥$20K liquidity, ≥200 trades/24h) by default; raw `/new_pools` when "Show risky tokens" is on.**
Live data: 18 of 18 `/new_pools` tokens scored red (pools minutes old, mostly
<$10K liquidity, no holder data yet). Since red is hidden by default, Fresh
would always be empty. The filtered query gives "new tokens that survived
their first hours" (live: 16 yellow, 2 green). The raw firehose is still one
toggle away, and both endpoints appear in "Show the API". Easy to revert.

**D14. Feed latency: stale-while-revalidate + 6s token-info budget + next-page prefetch.**
CoinGecko token-info latency varies from 0.2s to 3.7s per call, so a cold page
took 7–20s. Now:

- Cached pages are served instantly and refreshed in the background with
  Next's `after()`.
- A cold build waits at most 6s on token info. Cards still loading are left
  out of that response, never shown without a safety check, and appear on the
  next request.
- The next page is prefetched in the background.

Warm requests take ~10ms. A cold request after 15+ minutes idle takes ~7–10s.

**D15. Safety tuning on live data.**

- Mint _and_ freeze authority both unknown: confidence is low (capped at
  yellow) unless CoinGecko has verified the token (`gt_verified`), which
  covers bridged/Token-2022 tokens like STRK whose authority fields come back
  null. The reason text says exactly that ("Couldn't verify mint or freeze
  authority") instead of a vague "limited data".
- The volatility factor uses the worse of the 1h and 24h moves. A pool 17
  hours old that's up 1,685% was green and is now yellow.
- "Lopsided trading" needs ≥20 trades in 24h to be flagged (1 buy / 0 sells
  is noise, not signal).
- Copycat tokens are common (six "QuagBob" pools in one minute). A
  "duplicate name" warning is a good v2 signal; noted for the roadmap.

## 2026-12-06 — Phase 2

**D16. Server text carries money as `{{usd:N}}` tokens; the client renders them in the user's currency.**
Safety reasons and template summaries are generated once on the server and
shared by every user, but must read "Liquidity ₦21.7M — thin" for a Lagos user
and "KES 62.5M" for Nairobi. The browser swaps tokens for local amounts via
`useLocalText()`. AI summaries (Phase 4) will be told to avoid currency amounts
for the same reason.

**D17. UI kit: shadcn/ui (radix-nova style, Radix primitives) + next-themes.**
`shadcn init -b radix` was used. `--base-color` no longer exists in the
current CLI. Theme tokens live in `app/globals.css`: dark is the default, and
light uses darker safety colors so text keeps AA contrast.

**D18. Swipe-right never buys directly.**
It opens the confirmation sheet and the card springs back. Only a skip makes
the card fly away. Quick mode (Phase 4) can skip the sheet for green tokens,
but the wallet still prompts.

**D19. Deck behaviour.**

- The queue keeps its order across 60s auto-refreshes, so the card under your
  thumb never changes.
- Swiped tokens are remembered for the browser session.
- More pages load when fewer than 5 cards remain.
- Space pauses auto-refresh.

## 2026-12-06 — Phase 3

**D20. Swap flow: Jupiter Swap API V2, order → wallet signs → execute.**
Verified against the current docs and a live keyless quote
(`docs/samples/jupiter_order_quote.json`).

- **What's newer than the spec:** `/order` now also returns `priceImpact` (in
  percentage points), `inUsdValue`, `gasless`, and per-pair fees (`feeBps`,
  10 bps on most long-tail tokens). The buy sheet shows impact and fee.
- **Inputs:** Tailswipe only buys, paying with SOL or USDC. The server enforces
  this with zod, plus a $100 cap (5% tolerance for SOL price moves).
- **SOL reserve:** paying with SOL keeps back 0.003 SOL, which covers the new
  token account (~0.00204 SOL), fees, and the rent-exempt minimum. The sheet
  blocks the buy and shows "Add SOL" help when the wallet is short.
- **Keyless limits:** keyless Jupiter allows 0.5 requests/second per server IP.
  Quote previews refresh every 20s and are shared through an 8s server cache.
  For a busy deployment, set the free `JUPITER_API_KEY` (1 RPS).
- **Execute check:** `/api/swap/execute` refuses anything that isn't a
  deserializable, signed versioned transaction. The server never signs or holds
  keys.

**D21. Wallets: Wallet Standard discovery, our own connect dialog.**

- `wallets=[]`: Phantom, Solflare and Backpack register themselves through
  Wallet Standard.
- Android browsers get Mobile Wallet Adapter automatically (built into
  wallet-adapter-react).
- iOS and other mobile browsers without a wallet get "Open in Phantom" /
  "Open in Solflare" deep links.
- `@solana/wallet-adapter-react-ui` is no longer used; the dialog is shadcn,
  for brand consistency.
- The browser never calls an RPC: balances come from
  `/api/wallet/:address/balances` via the server's `SOLANA_RPC_URL`, so a
  private RPC key stays server-side.

**D22. My Snipes lives in localStorage (per wallet) for now.**

- Server sync without auth would let anyone write to anyone's list. Verifying
  signatures onchain is possible but not needed for the demo.
- Value = amount received × current CoinGecko price (`tokens/multi`), refreshed
  every 60s. Cost = Jupiter's `inUsdValue`.
- Phase 4's wallet page adds CoinGecko wallet PnL for the full onchain picture.

**D23. Buy-flow tests use a fake Wallet Standard wallet.**
`e2e/manual/buy-flow.mjs` registers a test wallet and mocks
order-with-taker/execute, while live quotes still hit Jupiter. It covers:
success, insufficient SOL, red-token acknowledgement, and execute failure. No
keys or funds are involved.

## 2026-12-06 — Phase 4

**D24. Quick mode skips the sheet only when everything checks out.**
All of these must hold, otherwise the normal buy sheet opens:

- Quick mode is on.
- The token is green.
- A wallet is connected.
- Balances are known and cover the buy.
- The SOL price has loaded.

The wallet approval always remains: it is the confirmation. Progress and the
result appear as a toast with a Solscan link, and the deck moves to the next
card after a successful buy.

**D25. Template summaries are the primary path; AI is optional.**
The product owner has only a CoinGecko key, so the app must be complete
without Anthropic.

- **Template:** rewritten to read like a human explainer: launch age, trading
  pace relative to liquidity ("very heavy / busy / steady / quiet"), price move,
  holders, then the biggest risk explained in plain English ("thin liquidity, so
  prices swing hard and selling can be costly"). It never repeats a fact and
  stays ≤ 40 words.
- **With a key** (`ANTHROPIC_API_KEY`), `/api/summary` upgrades the next 5
  cards in one batched call:
  - Model from `ANTHROPIC_MODEL`, default `claude-haiku-5-5`.
  - Thinking off, low effort, zod structured output.
  - Cached per pool in 10-minute buckets.
  - The server only summarises cards it built from CoinGecko data, so there is
    no prompt injection via the request.
  - Outputs with money amounts, advice or more than 45 words are rejected
    (template kept).
- **Without a key:** the endpoint answers `{enabled:false}` and the client stops
  asking. The UI labels the text "Quick summary".

**D26. Token page and wallet check.**

- **Token page:** `/token/[mint]?pool=` rebuilds the same card as the feed from
  CoinGecko pool + token info. It adds the full factor breakdown, locked
  liquidity, holder distribution (CoinGecko's actual buckets: top 10 / 11–20 /
  21–40 / rest) and top 20 holders (lazy). If no pool is given, it uses the
  token's top pool from `tokens/multi`.
- **Wallet check:** "Check a wallet" works for any address, read-only. It shows
  CoinGecko wallet PnL plus a quick per-holding risk check (honeypot,
  freeze/mint authority, GT score). This uses token info only, because PnL has
  no pool data; the page says so.
- **Params under cacheComponents:** client screens that read route params sit
  inside `<Suspense>`. Client code never reads the clock during render (the AI
  summary map is an external store, not query `initialData`).

**D27. "Show the API" overlay.**

- Driven by the endpoint registry, so labels can't drift from the server.
- Each tag shows the endpoint path, our cache TTL and a docs link.
- Toggle: the `</>` button (desktop header, token and wallet pages) or Settings.

## Phase 5: polish, performance, security

**D28. Security headers and Content Security Policy.**

- Header-based CSP from `next.config.ts`, applied to every route:
  - `default-src 'self'`.
  - `img-src https:` because token logos come from many hosts.
  - `connect-src 'self'` plus localhost websockets for Android Mobile Wallet
    Adapter. The browser only ever talks to our own origin; CoinGecko, Jupiter,
    the Solana RPC and Anthropic are called server-side.
  - `frame-ancestors 'none'`, `object-src 'none'`.
- `script-src` keeps `'unsafe-inline'`. Nonces need fully dynamic rendering,
  which is incompatible with Partial Prerendering (Next.js docs); the app has no
  user-generated HTML, and every external input is zod-validated.
- Also sent: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`,
  `Permissions-Policy` and COOP (`same-origin-allow-popups`, so wallet popups
  work). HSTS and `upgrade-insecure-requests` are sent on Vercel only, so
  localhost still works over http.
- `poweredByHeader: false`.
- Analytics are anonymous counters only: `/api/events` accepts an allow-listed
  event name, with no IDs, wallets or IPs. Counts live in Redis when configured,
  otherwise in memory. `/api/stats` feeds "Live stats" on How it works.

**D29. The wallet stack and the animation engine load lazily.**

- **Problem:** Lighthouse mobile performance was 80 on `/` and 77 on `/swipe`.
  A 366 KB chunk (wallet-adapter, Wallet Standard, Mobile Wallet Adapter,
  web3.js) was on every page's critical path.
- **Fix:**
  - The app talks to a small wallet "shell" (`lib/client/wallet.ts`: address,
    wallets, select, disconnect, sign bytes).
  - The real stack lives in `components/wallet/WalletRuntime.tsx`, loaded with
    a dynamic `import()`: at idle for returning users (a remembered wallet, so
    auto-reconnect is quick), after 5 s for new visitors, or immediately on the
    first Connect tap.
  - Nothing else imports wallet-adapter or web3.js in the browser.
- **Gotcha we hit:** `WalletProvider wallets={[]}` builds a new array each
  render. Once the provider sat below shell state, that caused an update loop.
  We now use a module-level constant and `memo` the runtime.
- framer-motion uses `LazyMotion` + `m.*` with async `domMax` features
  (`strict`, so a stray `motion.*` fails loudly). The buy sheet is
  `next/dynamic`, loaded on the first Buy tap.

**D30. First paint is server-rendered (`/swipe`, `/token/[mint]`).**

- **Problem:** with the JS fixed, `/swipe` was still ~4.3 s LCP on Lighthouse's
  simulated phone, because the first card was drawn only after JS ran and then
  fetched `/api/feed`.
- **Fix:**
  - The page's static shell prerenders.
  - Inside `<Suspense>`, a request-time component (`connection()`) streams the
    first page of the default feed (Trending, risky hidden) into the same HTML
    response, from the same server cache `/api/feed` uses.
  - The deck starts from it (`initialData`); the browser takes over refreshes.
  - The token page does the same with `getTokenDetail`.
- **Never block the page:** `prefetchWithin` caps the server wait at 1.5 s. On
  a cold cache or a CoinGecko 429 the page renders the skeleton, and the browser
  fetches as before. The server work keeps going, so the cache warms anyway.
- **Hydration must match exactly:**
  - Money formatting now sets `minimumFractionDigits` explicitly. Node printed
    "$1.0M" where Chrome printed "$1M", so React discarded the server HTML.
    Covered by a unit test.
  - The card's price row has a fixed height and length-based font size. The
    server renders USD and the browser may switch to local currency, so the row
    must not change height (it caused CLS 0.1).
- **Tests:** e2e mocks the API in the browser, so Playwright's dev server runs
  with `SERVER_PREFETCH=off`.
- **Result (Lighthouse mobile, production build):**
  - Performance: `/` 100, `/swipe` 100, `/token` 99, `/wallet` 100,
    `/how-it-works` 100.
  - Accessibility, Best Practices and SEO: 100 on every page.
  - LCP 0.9 s on every page.

## Phase 6: Blinks

**D31. Blinks: buy from a post, built on Jupiter `/build`.**

- **What:** a Solana Action at `/api/actions/buy/[mint]`.
  - `GET` returns the token's Safety Score, level and summary (USD), "Data by
    CoinGecko API", and buttons for $1 / $5 / $10 plus a custom amount (max $100).
  - `POST ?amount=` with `{account}` returns an unsigned transaction.
  - `/actions.json` maps shared `/token/*` links to the Action.
  - The icon is a generated 600×600 PNG (`/api/actions/image/[mint]`, `next/og`).
  - The token page has "Copy Blink link"
    (`https://dial.to/?action=solana-action:<encoded url>`).
- **Why not `/order` like the app?** Jupiter's docs (2026-12-06) say `/order`
  transactions are built for `/execute`: JupiterZ quotes need a market-maker
  signature added there, and gasless routes need a sponsor signature. A Blink's
  wallet signs and sends the transaction itself. The documented self-send path
  is `GET /swap/v2/build`.
  - It returns raw instructions plus lookup-table addresses and a blockhash.
  - We assemble a v0 transaction with the user as fee payer and sole signer.
  - We simulate it on our RPC to size the compute-unit limit (×1.2).
  - A failed simulation returns a friendly error, so the wallet never prompts
    for a transaction that would fail.
  - Sample: `docs/samples/jupiter_build.json`.
  - Trade-offs: Metis routes only (no RFQ), and slippage is a fixed 3%, shown
    in the wallet message, because these are volatile long-tail tokens. `/build`
    shares the keyless 0.5 RPS limit; the endpoint also has its own rate limit
    (10 buys/min per IP).
- **Guardrails, same as the app:**
  - The wallet always asks for approval.
  - Amounts are $1–$100, zod-validated server-side, with the mint and account
    checked.
  - Red tokens show the card but buttons are disabled. The server re-checks
    safety at buy time and refuses red.
  - SOL must cover amount + reserve (`planBuy`), otherwise an "Add SOL" message.
- **Spec details** (Actions spec v2.3 / @solana/actions 1.6.6 constants):
  - CORS `*` only on Action routes and `/actions.json`.
  - Headers `X-Action-Version: 2.4` and
    `X-Blockchain-Ids: solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`.
  - Errors are `{ message }` plus our `{ error: { code, message } }`.
  - `links.next` is an inline "completed" card.
  - We don't depend on `@solana/actions` (it pulls in QR and crypto libraries
    for a few constants).
- **Not verified:** whether X unfurls Blinks inline depends on Dialect's
  registry, whose docs were unreachable during this phase. The dial.to link
  works without registration; registering the deployed domain is a follow-up
  for the owner.
- Blink buys aren't in My Snipes: that list lives in the buyer's own browser
  storage. Counted as `blink_view` / `blink_tx` in analytics.

## Phase 8: "Honey Comet" redesign

- **Brand:** an original comet mark: a starburst head with a striped,
  honey-coloured tail. It takes the owner's two references (a shooting star and
  a bee's tail) as ideas only; no clipart is copied (one reference was
  watermarked stock art). Drawn by hand in SVG (`components/brand/CometMark.tsx`),
  also used as the favicon (`app/icon.svg`).
- **Palette:** near-black background with "honey" as the action colour.
  Green/amber/red stay reserved for safety, so colour always means risk.
- **UI patterns:** taken as ideas from popular consumer crypto apps, not
  copied: an icon side rail, a search box with Paste and a `/` shortcut, a live
  ticker, a "what's moving" side panel and subscript prices.
- **Search:** uses `/onchain/search/pools?network=solana` (verified; sample in
  `docs/samples/search_pools.json`). A pasted mint address skips search and
  opens the token. Results go through the same candidate filter as the feeds.
- **Watchlist and streaks:** kept in localStorage only (no accounts, nothing
  sent). "Dodged" = skipped a red token or one with a hard flag. Successful
  buys count as snipes.
- **"Snipe" wording:** the buy button now says "Snipe ₦1,355". Its accessible
  name starts with the visible text ("Snipe … : buy"), to meet WCAG 2.5.3.
- **Card backdrop:** the first version used the token's own logo, blurred. That
  image became the page's largest element and dropped /swipe Lighthouse to 86
  (LCP 4.0 s). It was replaced by a CSS glow in the safety colour: no download,
  LCP 0.9 s, score 100.
- **Short phones:** below 700 px of viewport height, the card hides its
  sparkline and in-card attribution, so the 15-second read is never cut off.
  The page footer still shows "Data by CoinGecko API", and the chart is one
  swipe up.
- **In-app buy vs Blinks:** the in-app buy uses Jupiter `/order` + `/execute`,
  which gives better routing and gasless support. Blinks use `/build` so any
  wallet can sign from a post. Both are real $1 micro-buys on Solana.

## Phase 8b: landing broadcast + ocean footer

- **How it works on the home page:** told as "TSN · Tailswipe Swipe News", a
  scroll-driven news broadcast.
  - Cosmo, an original comet mascot, anchors six segments: feed, safety desk,
    red flags, 15-second read, $1 snipe, Blinks.
  - A pinned TV shows each segment's scene, plus a Shield box that counts up
    from scanning to caution (yellow) to safer (green).
  - A "safety wire" crawl lights each check green or yellow as it airs.
  - A progress line has jump dots.
  - Every number comes from `SAFETY_CONFIG` and the shared wording in
    `lib/safety/copy.ts`, so the show can't drift from the real score.
  - The TV is decorative (`aria-hidden`); the same story is real text beside it.
- **Ocean footer:**
  - Layered SVG swells with a honey line, drifting at different speeds and
    looping seamlessly.
  - Above a live sunset ocean drawn by our own WebGL fragment shader (no
    libraries, no copied shader code): a flat-plane intersection, a sum of
    sharp-crested directional waves, Fresnel sky reflection, sun glitter and
    horizon haze.
  - It runs only while on screen and the tab is visible, with a capped pixel
    ratio.
  - Reduced motion shows one still frame. Without WebGL, a CSS gradient stays.
- **Cost:** landing Lighthouse 97 / 100 / 100 / 100 (performance /
  accessibility / best practices / SEO).

## Phase 8c: billboard, landing fixes, Jupiter reliability

- **Jupiter "temporarily unavailable" (PENGU):**
  - Our log showed `/api/swap/order` returning 502 after 10–15 s.
  - At the same moment the wallet RPC also timed out, so this was a network
    blip.
  - Direct Jupiter `/swap/v2/order` calls answered 200 in about 0.3 s.
  - The base URL is unchanged and no key is required. Keyless use is limited to
    0.5 requests a second, so expect HTTP 429 above that.
  - Fix:
    - shorter timeouts (7 s);
    - one automatic retry for timeouts, network errors and 5xx (never for 429
      or 400);
    - a sanitized log line (path, code, status, time; no query, no key);
    - error messages that say what happened (timeout 504, unreachable 502,
      upstream 502 with HTTP status).
  - The client also retries 502/504 quotes once.
  - `JUPITER_API_KEY` stays optional (free key at developers.jup.ag/portal).
- **Card reasons:** `cardReasons()` always shows the first risk, which is the
  same one the summary's "Main risk" names, next to positives. Cards never
  show only good news.
- **Sparkline colour** follows first vs last close of the drawn range. A
  "chart 24h ±x%" label explains why it can differ from the 24h pill (pool
  window vs candles).
- **Ticker:**
  - Uses the same safety engine as the feed.
  - Red tokens are hidden unless "Show risky" is on.
  - A green or yellow dot is shown before each symbol.
  - CoinGecko attribution is pinned at the end.
- **Prices:**
  - Never truncated; the font steps down by length.
  - Subscript-zero for tiny values.
  - Local currency first, ≈ USD under it.
  - Currency switcher in the landing nav; Africa/Lagos auto-detects NGN.
- **Stickers:** NOPE and SNIPE alternate on a 6 s loop in sync with a card
  sway, never both at once. They stay still under reduced motion.
- **Blink claim kept:** verified end to end.
  - actions.json, GET and POST all work; POST returns an unsigned v0 tx with
    the user as fee payer.
  - Mainnet simulation succeeded (211k compute units).
  - Inline unfurl on X still needs a public deploy and Dialect registration.
- **Billboard:** features are projected onto a skyscraper billboard.
  - Deterministic skyline, so it's SSR-safe.
  - Panels light up on hover or touch; they auto-rotate on desktop, and the
    centred panel lights on phones.
  - Each panel has a mini demo.
  - The title has an animated green underline.
- **Billboard v2 (city tower):** replaced the projector concept with a
  Times Square-style glass tower at blue hour, fully in view from the antenna
  to the street.
  - A curved LED screen wraps the cylinder; elliptical corners and edge
    shading sell the curve.
  - A branded marquee band under the screen carries the Tailswipe mark and a
    crawl.
  - Below that: a lit lobby, the sidewalk, and the road with passing light
    trails.
  - Neighbouring glass towers carry their own ad screens.
  - No people.
  - All drawn in code (CSS and SVG, no photos or third-party logos).
  - Panel hover, tilt, spotlight and demos are unchanged.
- **Billboard v3 (real 3D tower):** the drawn tower read as flat.
  - Downloading a stock photo was blocked here.
  - Instead the tower is a real CSS 3D scene: a street-level camera looking
    up, a cylinder made of facets, and a wrap-around LED screen.
    - Each 5° strip shows its slice of one shared panel layout, so the screen
      truly curves.
    - Hover and touch still work, because every copy of a panel reports the
      same index.
    - All copies are `aria-hidden`; screen readers get an `sr-only` list of
      the six features.
  - Glass facets reflect the sky and a wrapped skyline and are lit by a sun
    from the left; the screen dims as it turns away.
  - Our brand band takes the place of the exchange's band; there is a
    limestone neighbour and a glass neighbour with a portrait ad screen.
  - Phones get a taller, narrower tower without the neighbours.
- **Landing nav:**
  - "How it works" and "Watchlist" are now on-page section links that scroll
    on every click. Next's `<Link>` ignored a hash you were already on, so a
    second click did nothing.
  - On phones they sit in a small row under the header (they were hidden).
  - "Open app" is the way into the app.
- **Watchlist explainer:** a home-page section on what the Watchlist is and
  how to use it.
  - Three steps: star, watch, decide.
  - Covers privacy: browser-only, up to 100 tokens.
  - Shows a live example built from the same cached ticker query (no extra
    CoinGecko calls).
  - Shows 24h change, not a made-up "since saved" figure.
- **Start swiping hover:** a honey-to-green blend with a green glow.
- **Tower lobby ticker:** live trending pools crawl round the ground floor.
  - Same query as the ticker strip; the red-token rule and safety dots apply.
  - It's decorative, so pointer-events are off and every strip stays in sync.
- **New anchor, Devemah:** the How it works broadcast is now presented by
  Devemah, an original cartoon gecko in a TSN blazer with a honey tie and a
  mic.
  - Gecko features: golden slit-pupil eyes, sticky toe pads, a curly striped
    tail.
  - Drawn in code and deliberately unlike CoinGecko's logo.
  - Each segment's line is shown like a social post with a round profile
    picture, "Devemah", a badge and "TSN anchor". No @handle, so it can't
    collide with a real account.
  - Replaces Cosmo the comet.
- **Share from a card (fixes an overclaim):** Devemah said "share a card and
  friends can buy straight from the post", but sharing only existed on the
  token page.
  - Now "Share this card" sits in the details sheet (swipe up) and the
    desktop side panel.
  - Share opens the phone's share sheet or copies a Blink link (`dial.to` +
    our Action URL). "Copy Blink link" copies it directly.
  - Red tokens share a plain page link only, never a Blink.
  - The token page uses the same helpers.
  - The wording now says what is true today: friends open the link, connect
    their own wallet and buy. Buttons inside an X post need deploy + Dialect
    registration (README says so).
- **Share menu with apps:** Share opens our own menu instead of only the
  system sheet: a pop-out on wide screens and a bottom sheet on phones.
  - X, WhatsApp, Telegram, Facebook and Reddit use their official web share
    links, pre-filled with the Blink link and a short line.
  - Discord, Instagram, TikTok and YouTube have no web share link. We copy
    the link and open the app, and the menu says so.
  - "More" opens the system share sheet where the browser has one; "Copy"
    copies the link.
  - Brand marks are simple hand-drawn SVGs in each brand's colours (no icon
    package; installing one was blocked), used only to label the buttons.
- **Share pop-out position:** on wide screens the menu anchors to the whole
  "Share this card" box and opens to its right, so it never covers the token
  details.
  - It's compact (248 px, three columns), with a honey outline and glow and
    an arrow back to the box.
  - It fits beside the side panel at 1440 px. On narrower windows Radix moves
    it to where there's room.
  - Phones keep the bottom sheet.

## Live voice broadcast and the Dvm rename

- The "How it works" anchor is now called **Dvm** (it was Devemah), at the
  owner's request. `Devemah.tsx` was renamed to `Dvm.tsx` with
  `DvmAnchor`/`DvmAvatar`.
- **Voice:** Dvm reads each segment aloud using the browser's built-in
  text-to-speech (Web Speech API).
  - It's free and needs no key.
  - Nothing is sent to our server.
  - We considered a paid TTS API and rejected it: it would need a second key,
    which breaks the "only COINGECKO_API_KEY" rule.
- **One tap to start:** browsers block sound until the visitor taps something.
  The "Tap to hear Dvm" button on the TV turns sound on. After that, scrolling
  to a new segment makes Dvm read that segment.
- **When it stops:**
  - Sound stops when the broadcast scrolls out of view or the tab is hidden.
  - Tapping again mutes it.
- **How it reads:**
  - Each script is split into sentences, because some engines cut off long
    speech after about 15 seconds.
  - A few words are respelled so they're pronounced right ("Coin Gecko",
    "$10K" read as "10 thousand dollars").
- **Visual cues:** Dvm's mouth moves and equaliser bars pulse while he's
  speaking.
- **Device differences:** the voice depends on the device and browser. We pick
  the best common English voice available (Samantha, Google US English,
  Microsoft Aria, and others).
- **No speech support:** if a browser has no speech support, the button is
  hidden and the page reads as before.

## Dvm's voice v2: only her lines, a warm female voice

- **What she reads:** Dvm now reads only her own line in each segment, the
  quote in her post. The headline and article text stay silent, at the
  owner's request.
- **Dvm is a woman.** The voice picker scores every voice the device offers
  and picks the best English female voice, in this order:
  - natural (neural) voices, such as Microsoft Ava, Emma or Jenny in Edge or
    on Windows 11;
  - Apple "Premium" or "Enhanced" downloads, such as Ava, Zoe or Allison;
  - Chrome's Google female voices;
  - the classic built-in voices, such as Samantha or Karen.
    It never picks a known male voice while a female one exists.
- **Delivery:** slightly slower (0.94) and slightly higher (1.08), for a warm,
  confident delivery.
- **Limit:** browsers can only use voices that are installed on the device. A
  basic Mac has only the "compact" voices, so it sounds flatter than Edge or a
  Mac with a Premium voice downloaded.
- **For the same voice everywhere:** use recorded audio clips for the six
  lines. Those would need a recording, or audio made with a text-to-speech
  service by the owner. They were not added.

## Dvm's look: lashes and earrings

- Dvm now has long curled lashes with eyeliner, which blink with her eyes.
- She also wears gold hoop earrings with a pink gem that sway gently (still
  when the visitor prefers reduced motion).
- Both are on the TV anchor and on her round profile picture, at the owner's
  request.

## Dvm's voice v3: recorded clips first

- **Why:** the owner rejected the browser voice as not good enough for a TV
  reporter. Browsers can only use voices installed on the device, and no code
  setting can make the basic voices sound like a professional anchor. A
  consistent, broadcast-quality voice needs recordings.
- **How it works:**
  - The broadcast plays `public/voice/dvm-1.mp3` … `dvm-6.mp3` when they
    exist. On page load, one small HEAD request checks for `dvm-1.mp3`.
  - If the clips are missing, the browser's speech is the backup. Its delivery
    is now natural pitch at a steady pace (1.0 / 0.98); a raised pitch made the
    basic voices sound thin.
  - The clips are static files, so the app still runs with only
    COINGECKO_API_KEY. No voice-service key is ever in the app.
- **Script:** the owner chooses the voice (a voice service they use, or a
  person). The script and voice direction are in `docs/voice/DVM_SCRIPT.md`.

## Dvm's voice v4: Kokoro recordings

- **The voice:** the six clips in `public/voice/dvm-1.m4a` … `dvm-6.m4a` were
  made with Kokoro-82M, voice `af_heart`: a warm American female voice, at
  speed 0.96. The owner asked for the work to be done for them and approved
  the install.
- **Licence:** Kokoro is open source under Apache 2.0, so public and
  commercial use is allowed. No account or key is needed, and nothing about
  the user was sent anywhere.
- **Where the tools live:** Python 3.12, kokoro-onnx and the model files were
  installed in the session scratch folder, not in the project. The project
  keeps only the generator script `scripts/make-dvm-voice.py` and the six
  clips, which total about 260 KB.
- **Format:** AAC in .m4a at 64 kbps, mono 24 kHz, made with macOS
  afconvert. ffmpeg isn't installed, and every modern browser plays AAC.
- **Checks:**
  - Every clip has normal loudness and speech throughout.
  - The dev server serves the clips as `audio/mp4`.
  - Real Chrome plays them.
- **Tests:** the backup-voice e2e test now hides the clips, so both paths
  stay covered.
- **To change the voice:** rerun the script with another Kokoro voice, for
  example `af_bella` or `bf_emma` (British).

## Anchor renamed to Talia

- **The rename:** at the owner's request, the anchor is now **Talia**, a
  clearly feminine name, instead of Dvm.
  - Components: `Talia.tsx`, `TaliaAnchor` and `TaliaAvatar`.
  - Clips: `public/voice/talia-1.m4a` … `talia-6.m4a`.
  - Files: `scripts/make-talia-voice.py` and `docs/voice/TALIA_SCRIPT.md`.
  - The text on the page and in the tests.
  - Older entries in this log still say Dvm because they describe the past.
- **The voice:** the clips (Kokoro `af_heart`, which the owner loves) were
  kept as they are; her lines never say her name.
- **Layout fix:** "Tap to hear Talia" is longer, and on 360 px phones it
  covered the LIVE label and the Shield box. On phones the button now has its
  own row above the TV; from 640 px up it stays on the TV.

## Expansion E0/E1: stocks, ETFs and real-world assets (8 Dec 2026)

The docs were read on 8 Dec 2026, and a real test call was made to every
endpoint in spec section 3; the samples are in `docs/samples/`. Where the
docs or real data disagree with the expansion spec, they win. These are the
changes.

- **What an RWA id means:** it is the **underlying asset** (`nvidia`,
  `gold`). Each one has many tokens, one per issuer and chain. A swipe card
  is a **Solana token** (mint + issuer) grouped under its underlying asset.
- **Pre-IPO:** `/rwas` has no pre-IPO type; `asset_type` is only stock, etf
  or commodity. Pre-IPO tokens are classified by issuer: Republic, PreStocks
  and Tessera. Their Solana tokens exist (OpenAI, SpaceX, Kalshi,
  Anthropic…), so the Pre-IPO tab will show.
- **Price tracking is "vs. market average":** the docs state that
  `tokenized_market_data` is "the aggregated onchain tokenized market, not
  the underlying asset's spot market", and no other field holds the real
  stock price. The factor is labelled "vs. market average", and tests check
  that the reasons never say "underlying".
- **"No Solana liquidity" means no pool and no Jupiter route:** real data
  showed many Ondo and xStocks tokens with no public pool on GeckoTerminal
  that Jupiter still routes through market makers (6 of the first 25 checked
  routed with zero visible pools). Calling those hard red would be wrong.
  - A route but no pool makes the liquidity factor unknown, with the reason
    "No public pool: Jupiter routes it through market makers".
  - No pool and no route is hard red.
- **Tradable checks run in a queue:** Jupiter keyless `/order` allows 0.5
  requests per second. Checks run in one background queue, most liquid
  first, with results cached for 30 min. "Busy", timeout and network errors
  are retried later and never recorded as "not tradable". Only Jupiter's 400
  ("no route") counts as false.
- **Pro-only list:** it comes from the docs' Demo section compared with the
  Pro section. A real 401 from `/rwas/{id}/tickers` and `/market_chart`
  confirmed it ("exclusive to Basic plan or above").
  - New: RWA tickers and chart, coins megafilter, fear & greed chart, global
    market-cap chart.
  - **Already used by today's app:** the pools megafilter (default Fresh feed
    and Safer), tokens multi (My Snipes, watchlist), top holders, wallet PnL.
  - On a Demo key, paid endpoints are never called: they return
    `PLAN_REQUIRED`, which the UI shows as "Available with CoinGecko
    Pro/Analyst plan".
  - Fresh and Safer need Demo fallbacks (trending_pools and new_pools with
    the same filters applied on our server). This is scheduled for E2/E4;
    without it the default feed would fail for a judge with a Demo key.
- **Latest fear & greed:** taken from `/global` (`fear_and_greed_index`),
  which works on both plans.
- **Resolver cost and pacing:** there is no batch endpoint for "token →
  asset → issuer → Solana mint", so it needs about 1,100 `/rwas/{id}`
  calls per build.
  - The first 60 assets by volume load at about 5 calls/s, which filled the
    tabs in 20.6 s on a cold dev server.
  - The long tail loads at about 2.5 calls/s.
  - The first test ran faster and caused 429s on the user-facing meme feed.
    Now any 429 makes the resolver pause 15 s, so users always go first.
- **Background work on Vercel:** builds run inside `after()` with
  `maxDuration = 300`. Progress is published to the cache in stages, so an
  interrupted build resumes cheaply because the CoinGecko responses are
  cached.
- **Admin refresh:** the secret goes in an `Authorization: Bearer` header,
  not the URL, so it never appears in access logs. The route is a 404 when
  `ADMIN_SECRET` is unset.
- **NYSE hours:** holidays and early closes for 2026–2028 were copied from
  nyse.com/markets/hours-calendars, read 8 Dec 2026. It's a published
  schedule, not market data.

### E1 tuning from real data (8 Dec 2026, after showing 10 scored cards)

- **Ondo tokens use RFQ:** Jupiter routes Ondo tokens through **JupiterZ**
  (`router: "jupiterz"`, professional market makers, RFQ) with about 0.1–0.2%
  price impact, while their public pools hold about $2K.
  - The route type is now recorded ("rfq" or "pool").
  - For RFQ tokens, pool liquidity and pool volume are unknown (their weight
    is shared out), not "thin".
  - The card says "Bought through Jupiter's market makers (RFQ), not public
    pools".
  - Result: TSLAon went from 57 (yellow) to 98 (green).
- **Stale prices in small pools:** NVDAon looked −5.3% off because its
  $1.6K pool price was stale; its Jupiter quote was about $133, on target.
  Below a $10K pool, the price shown and used for tracking is CoinGecko's
  all-venue token price (`/coins/markets`). That is still CoinGecko data, and
  Jupiter's quote is never used as a market price.
- **Market-hours-only tokens:** Jupiter refused one quote with "Trading is
  not available outside of market hours". That reply is now its own state,
  `market_closed`: it is not a hard red, it is re-checked every 15 min, and
  the card says "Buys open during US market hours only". The spec's "Token
  trades 24/7" note can't be shown on these tokens; E2 will word the card by
  state.
- **Volume wording:** the reason now says "Little trading in Solana pools",
  because the 24h volume shown on the card covers every venue and chain.
- **Counts:**
  - 1,092 tokenized assets; 783 have a Solana version (1,100 Solana tokens);
    251 have a visible public pool.
  - Jupiter route check, read-only, 675 checked so far: 552 routed (82%).
    By issuer: Ondo 277/313, xStocks 181/254, Backpack 66/76, Securitize
    12/13, PreStocks 8/8, Tessera 3/3, Republic pre-IPO 0/2.
- **Build time:** a full universe build took 735 s in the background. The
  first stage took 18.8 s cold, with zero 429s while the app was in use.

## Expansion E2: Swipe for stocks, ETFs and commodities (8 Dec 2026)

- **Switcher:** All · Memes & Long Tail · Stocks · ETFs · Commodities ·
  Pre-IPO, above the feed tabs.
  - Memes keep Trending / Fresh / Safer picks.
  - The RWA classes get Top movers / Most liquid / Newest.
  - **All is the default:** meme-first, with one tokenized asset after every
    3 memes, so Swipe stays the hero and RWAs are discovered naturally.
  - The server-rendered first page is All · Trending.
- **Swipe feed contents:** only Solana tokens that Jupiter can route, that
  are market-hours-only, or that are still being checked with ≥ $10K
  liquidity. Red is hidden unless "Show risky" is on.
- **Newest:** uses `/coins/list/new` (Pro only), so it is short (6 tokenized
  tokens today). On Demo it shows "Available with CoinGecko Pro".
- **RWA card:**
  - Header and identity: class chip, underlying ticker (hidden when it
    equals the symbol), and an issuer badge (blue if CoinGecko lists the
    issuer, amber if not).
  - Gauge: "Quality" under the ring; the level is shown by icon and score,
    not colour alone.
  - Price: local price, then USD, then the 1h/24h change.
  - Chart: a 7-day line from CoinGecko's sparkline, so no extra request.
  - Chips:
    - Solana liquidity, or "RFQ" for market-maker tokens;
    - volume;
    - "vs avg" (premium/discount against CoinGecko's average across
      tokenized versions);
    - fractional framing ("₦1,355 buys 0.66").
  - Holders moved to Details so the 15-second read fits an 844px phone.
- **Market-hours line:** stocks and ETFs only. Commodities and pre-IPO
  tokens have no US session.
  - Open: "US market open · closes in Xh".
  - Closed, token trades off-hours: the spec's note, "Token trades 24/7;
    price may drift…".
  - Closed, Jupiter only fills in session: "Buys open when the US market
    opens", not the 24/7 note, which would be untrue for these tokens.
  - Rendered client-side only, from a once-a-minute clock, so there is no
    hydration mismatch.
- **Eligibility notice:** the spec text, verbatim. It appears on the first
  RWA card, the asset page and the buy sheet until dismissed once
  (`rwaNoticeSeen` in settings). It never blocks anything.
- **Buying RWAs:**
  - Pays with USDC by default when the wallet holds ≥ $1 of it. Otherwise
    it uses SOL and says so.
  - The route row shows "· market makers" for RFQ, and the sheet is labelled
    "Quote by Jupiter".
  - Market-hours-only tokens can't be confirmed while the market is closed.
  - Quick mode applies to RWAs only when the token is green, routes now,
    and the notice was already seen.
  - The $100 server cap and the red-token checkbox are unchanged.
- **Asset page `/asset/[id]`:**
  - Chart with 1d/7d/30d/1y ranges, adding the dashed market-average line
    on Pro.
  - Quality reasons, 8 stats, other tokenized versions of the same
    underlying (from the cached universe, at no API cost), venues (Pro),
    the Solscan link, and Buy.
- **Template summaries:** RWAs keep the template summary (≤ 40 words) and
  are never sent to the meme AI summariser. "Polymarket (Pre-IPO)" is
  cleaned to "Polymarket".
- **Demo plan:** Fresh and Safer picks now degrade to free endpoints
  filtered locally to the same thresholds, so the default Swipe works on a
  Demo key.
  - Not yet run end-to-end on a real Demo key: our key is Pro. The unit
    tests cover the filters.
- **Decimals:** taken from GeckoTerminal tokens-multi during the resolver
  build (no extra calls). Until the next build, the buy sheet estimates
  tokens from the price.
- **Checks:** a read-only $1 USDC quote for SPYx, QQQx, GLDx and QQQ
  returned a Jupiter route (metis, about 0.1% impact). New end-to-end tests
  cover:
  - Stocks → card → skip → buy sheet with USDC;
  - the SOL fallback;
  - the market-closed lock.

## Expansion E3: Analyst mode P0 (8 Dec 2026)

- **One screener for everything:** memes and tokenized assets are
  normalised into the same `AssetRow` and go through one pure query
  function. That function is unit-tested and also serves the Swipe RWA tabs.
  - Meme rows come from the feed pages Swipe already caches (Trending,
    Fresh, Safer picks), so the screener costs no extra CoinGecko calls on
    a warm cache.
  - Memes show as "Jupiter" tradable: they come from live DEX pools, and
    Jupiter quotes them at buy time. Tokenized assets show their checked
    route state (Jupiter, Jupiter · RFQ, Market hours, Checking…, No route
    now), or "Not on Solana · view only".
- **Default sort is 24h volume.** For tokenized assets this is CoinGecko's
  all-venue volume, so stocks and gold top the "All" view. Unknown values
  always sort last in either direction.
- **Red rows hidden by default**, as in Swipe (same "Show risky" setting).
  The count of hidden rows is shown with a one-tap "show".
- **Filters live in the URL,** so a screen can be shared or bookmarked.
  State updates are local first and then mirrored to the URL. This fixed a
  race where a filter chosen right after a tab switch could undo the switch.
- **Market strip:**
  - Fear & greed comes from `/global`'s `fear_and_greed_index`, which works
    on Demo.
  - The 7-day trend line is Pro only; on Demo it is replaced by the 24h
    change, with a short "Available with CoinGecko Pro/Analyst plan" note.
  - Tokenized totals count each underlying once: today about $2.6B across
    841 tokenized stocks, and $9.1B across 1,092 tokenized assets.
- **Watchlist:**
  - It now holds tokenized assets too (`assetId`, `assetClass`), which link
    to `/asset/[id]` and are labelled "Quality: Strong/Fair/Weak".
  - Stars were added to screener rows, the asset page and the meme token
    page.
  - Sync by wallet is opt-in ("Sync with wallet"). It uses a signed
    message, not a transaction, because without a signature anyone could
    overwrite someone else's list.
  - Without Redis (our setup today) the synced copy lives in server memory.
    It works for the demo but doesn't survive restarts. With Upstash env
    vars it persists.
- **Demo live prices:** found that `/api/prices` (watchlist, My Snipes)
  relied on the paid tokens/multi. Added the free onchain simple-price
  fallback, test-called and saved to
  `docs/samples/onchain_simple_token_price.json`.
- **Interactive chart:** the asset chart has a crosshair readout on hover
  or touch and on ←/→ keys, plus 1d/7d/30d/1y ranges. View-only assets fall
  back to the market-average series when the token has no chart of its own.
- **Tests:**
  - New unit tests: query (filters, sort, unknowns last, paging,
    solanaOnly), meme → row, links/labels, market helpers, watchlist merge
    and hash, Ed25519 signature check.
  - New end-to-end tests at 1440px and 375px: Stocks + green only → sort
    by volume → open detail (with chart hover), starring from the screener,
    and an accessibility pass.
- **Results:** 204 unit tests and 55 end-to-end tests pass (3 skipped by
  design).

## Pro API only, tested live (8 Dec 2026)

- **What changed:** the hackathon requires a fully working app on the
  CoinGecko API, so Tailswipe now runs only on the **Pro API**, with no Demo
  mode. This replaces the Demo decisions in E1 and E3 above.
  - Removed: the `COINGECKO_API_PLAN` switch; the Demo base URL; the local
    pool-rule fallbacks for Fresh and Safer; the free price endpoint in
    `/api/prices`; and every "Available with CoinGecko Pro/Analyst plan"
    placeholder (market trend line, chart average line, venues, Newest RWA
    feed).
  - Fresh and Safer always use the pools megafilter. Live prices always use
    tokens/multi. The market strip always shows the 7-day trend line. The
    asset chart always shows the market average when CoinGecko has it.
- **A refused key fails loudly.** A 401/403 from CoinGecko is logged
  server-side (status and CoinGecko's message, never the key) and shown as
  "the server's CoinGecko key was refused", never as a silent downgrade.
- **Live check (`pnpm test:live`):** a script that drives the running app
  against the real API, with no mocks. It covers:
  - Swipe: the 3 meme feeds and the 3 RWA feeds.
  - Meme tokens: detail page, 4 chart ranges, holders, live prices and a
    wallet PnL report.
  - Search and currency rates.
  - Analyst: the screener, including "stocks, green only, by volume", which
    checks both the filter and the sort order.
  - The market strip, including the Pro trend line.
  - Asset pages: detail, 4 chart ranges and venues.
  - First run on 8 Dec: **27/27 passed** on our Analyst key.
- The Playwright tests still use recorded fixtures, so they stay fast and
  repeatable. The fixtures were recorded from the live API. The live check
  is the proof that the app works on real data.

## Expansion E4: Analyst P1 (8 Dec 2026, three days early)

- **Compare (up to 3):**
  - Lines show % change from the start of the range, so a $0.01 meme and a
    $5,000 gold token share one readable axis (never two y-scales).
  - Colours are categorical slots 1–3 (blue, orange, aqua), checked with
    the palette validator for colour-blind separation on our dark surface.
    Each line also has its own dash style and a direct label.
  - It has a keyboard and touch readout and a side-by-side table of 14
    figures. The picks live in a tray on the screener (kept per browser
    tab). Trying to add a fourth shows "Compare up to 3".
- **CSV export:**
  - Exports every row matching the current filters, not just the page
    showing. The first line is the required CoinGecko attribution with a
    UTC timestamp.
  - Text that starts with = + - @ gets a leading apostrophe so a spreadsheet
    never runs it as a formula.
- **Category heatmap:**
  - Three groups: Tokenized assets (default, our RWA theme), Memecoins and
    Top sectors.
  - Red/green follows the price-change colours used everywhere in the app,
    with a grey midpoint. Every labelled cell prints its signed % too, so
    colour is never the only cue.
  - It has a "Show as table" view, a readout for the hovered, focused or
    tapped cell, and dashed outlines where CoinGecko has no 24h change.
  - **Data fix found live:** CoinGecko's category figure said "Real World
    Assets +71.6%" and "Tokenized Assets +131%" in 24h. The categories' own
    top 250 coins moved +0.3% and +0.5%, checked with real calls. The jump
    comes from coins joining or leaving a category. Any category figure above
    25% is now recomputed from its coins and marked "(from its coins)".
- **Regression (8 Dec):** typecheck and lint clean; 212 unit tests pass;
  65 end-to-end tests pass (3 skipped by design: desktop-only and
  mobile-only); production build passes; live check 34/34 on our Analyst
  key, including the new heatmap, compare and CSV routes.

## Expansion E5: docs and deploy prep (8 Dec 2026)

- **README rewritten** for the expanded app: both modes, the full endpoint
  table (25 endpoints, with Paid marks), both score methods, eligibility and
  market hours, the environment table, and the three test suites.
- **Endpoint registry made honest:** it listed three endpoints the app never
  calls (`/coins/megafilter`, `/global/fear_and_greed_chart`,
  `/tokens/{mint}/pools`). They were removed, so "Show the API" and the
  README only show real calls. `/coins/list/new` (Newest tab) was called but
  missing, and was added.
- **Demo script** now covers a $1 meme buy, a $1 tokenized-stock buy (record
  in US market hours) and the Analyst flow, in 2:45.
- **Deploy:** Vercel Hobby works with Fluid Compute (routes may run up to
  300 s while the tokenized-asset data builds). Upstash Redis is now
  recommended, so that data is built once and shared by every instance.

## Card fit and landing story (8 Dec 2026)

- **Card text overlap fixed.** On short screens, a long 15-second read plus
  its reason lines ran past the card edge and showed through the card
  behind (seen on the NVDAX card). Each card now measures the space left in
  the browser and shows the whole summary plus as many whole reason lines as
  fit. If even the summary is too tall, it is cut at a whole line (the full
  text is always in Details). Cards behind the top card fade out at the
  bottom, so nothing can show through.
- **Landing page tells the whole product story,** so visitors understand
  Tailswipe without opening the app:
  - Hero: memecoins _and_ tokenized stocks in the copy, class chips that open
    the deck on that tab (`/swipe?class=stock`), an "Open Analyst" button,
    and a live phone card that alternates Safer memecoins with the most
    liquid tokenized stocks.
  - Three pillars under the hero (Memecoins, Real-world assets, Analyst),
    then numbered chapters: 01 Memecoins (the broadcast), 02 Real-world
    assets, 03 Analyst mode, 04 Under the hood.
  - Chapter 02 is all live data: tokenized-stock and total tokenized market
    cap, Solana tokens tracked, what $1 buys, the top three of each class,
    every Tesla token on Solana ranked by Quality Score, the score's six
    weights, live US market hours, and the eligibility note.
  - Chapter 03 shows a live, shrunk-down Analyst screen (market strip, green
    stocks by volume, tokenized category heatmap, 7-day compare) plus the six
    Analyst features.
  - Chapter 04 lists every CoinGecko endpoint the app calls, read from the
    same registry that drives "Show the API", so the page can't drift from
    the code.
  - Nothing on the landing page is hard-coded: every figure comes from the
    app's own API routes, and so from the CoinGecko Pro API.
- **`/swipe?class=`** is read on the server (inside the part that already
  streams), so the deck opens on the right tab with no flash.
- README: the hard-red rule now says "no pool and no Jupiter route", which is
  what the code does.

## Fix round: RWA cards, ticker, responsive layout (8 Dec 2026)

- **Ticker follows the asset class.** Stocks/ETFs/Commodities/Pre-IPO tabs show
  only that class (most liquid first, linking to asset pages); Memes shows memes;
  All alternates top stocks with memes. Red tokens are never in the ticker, even
  with "Show risky tokens" on (it's a teaser, not a feed). Memes down more than
  40% in 24h are hidden unless risky tokens are shown. Rules in
  `lib/feed/ticker.ts`, unit-tested; the landing billboard uses the same rules.
- **Chart label** moved out of the plot into a row above it ("7D" left, change
  right); the line has 6px padding top and bottom. The block keeps its height.
- **No "…" cuts.** The 15-second read shows whole lines; when it doesn't fit,
  the last line fades and "Read all" opens the full text and every reason over
  the lower card (pointer events stop there, so reading never swipes). On short
  cards the chart, then the stat chips (both in Details), give way first so at
  least two lines show. Reasons wrap and are measured, not truncated. The
  market-closed note wraps fully (on screens under 700px tall it moves to
  Details and the buy sheet). Long names step down a size, then wrap to two
  balanced lines, with the full name as a tooltip. RWA names drop the repeated
  issuer ("SpaceX (Backpack Securities)" → "SpaceX"): the issuer has a chip.
  Stat chip text auto-sizes to the chip's real width (container query units).
- **Disclaimer:** each tokenized-asset card says "A token issued by {issuer},
  not the share itself." above the attribution; the page footer has
  safe-area padding.
- **Side panel** only from 1024px (fluid 320 to 400px wide, all text wraps);
  below that, Details is the swipe-up sheet, so the card is never squeezed.
  The top bar's search box can now shrink, so the bar fits at 768px.
- **Local currency:** prices were already local-first (₦ for Africa/Lagos,
  USD underneath). The Quality Score reasons were the gap: they printed USD.
  They now use {{usd:N}} tokens like the meme reasons.
- **"$1 buys 0.0077 SPCX"**: the amount always carries the symbol.
- **"Buy" for real-world assets** (button, drag stamp, keyboard hint, success
  message); "Snipe" stays for memes.
- **Quality Score v2 (`rwa-v2`)**: known Solana liquidity under $50K caps the
  score at 69 (yellow); 24h volume under $10K adds "Low trading activity"
  (amber). Unknown liquidity (RFQ market makers) is not treated as thin.
  Live before → after: TSLAx 99 → 99 green, CYPH 87 → 87 green,
  FLWS 72 green → 69 yellow ($31.3K liquidity, $8.6K volume).
- **RWA tabs default to "Most liquid"** (all four classes, for consistency), so
  well-known names come first; Top movers and Newest are still there.
- **Playwright viewports** set to exactly 375px and 1440px (were Pixel 7 at
  412px and 1280px), matching the README. QA screenshots in `docs/qa/`.

## RWA buyability: honest Buy buttons (8 Dec 2026)

- **What "buyable" means:** Jupiter Swap V2 `/order` builds a $1 USDC buy for a
  funded test wallet, and that exact transaction passes Solana
  `simulateTransaction` (sigVerify off, fresh blockhash). Nothing is signed or
  sent. Cached 30 min per token (market-closed 15 min, failed test 5 min), in
  one priority queue (what people look at first, then most liquid), because
  keyless Jupiter allows 0.5 requests/second.
- **SOL is a second way to pay, not a condition.** The brief asked for USDC
  AND SOL. Live data: Jupiter answers "Only USDC is available for swapping with
  Ondo tokens" for every Ondo token, yet their USDC buys simulate fine. The
  strict rule would have hidden ~300 buyable stocks and ETFs. We record
  `payWith` (USDC, SOL) instead; the buy sheet offers SOL only where it routes.
- **Test wallet:** `BUY_CHECK_TAKER`, a public address (not a secret). Default:
  a large, long-lived USDC holder on mainnet. Without funds Jupiter returns
  "Insufficient funds" and no transaction (seen live with a fresh wallet), so
  the test needs a funded address. Change it in `.env.local` if you prefer
  your own (it must hold > $1 USDC and a little SOL).
- **Restricted** = the simulation hits the issuer's rules: Token-2022 "Account
  is frozen" (0x11 from a token program), a failure inside the mint's own
  transfer-hook program, allowlist/KYC wording, or a paused mint. Also: no route
  - new holders frozen by default (KYC gate). An empty wallet (insufficient
    funds) is never read as restricted. Unknown failures = not buyable now
    (shown as "No Solana market yet"), re-tested in 5 minutes.
- **Ondo's $1 minimum:** some Ondo tokens answer "Ondo swaps have a minimum
  size of $1 USD" to exactly $1; the check retries at $1.10 (ACNON → buyable),
  and the buy sheet says "need a little more than $1 after fees. Try $2."
- **Wallet re-check:** with a wallet connected, the buy sheet builds the
  user's own transaction and simulates it before Confirm is enabled
  ("Test run passed for your wallet"). Confirm simulates again.
- **Access link** for restricted tokens: CoinGecko `/coins/{id}` →
  `links.homepage` (first https link), cached a day. No homepage = no link.
- **Feed:** RWA class tabs show buyable tokens (and still-checking ones with
  ≥ $10K liquidity). "Show view-only assets" adds restricted / no-market ones
  after them. Swipe right on those saves to the watchlist. A tab with nothing
  buyable shows an explainer. The All tab stays buyable-only.
- **Buy sheet:** USDC default, SOL fallback; "You receive ≈ 0.00026 XAUT0 ≈
  0.00026 oz of gold" (ounces only when the token is priced as one ounce
  against CoinGecko's per-ounce reference, within 10%); price impact > 3%
  blocks; Jupiter fee plus any Token-2022 transfer fee (PreStocks 1%, Tessera
  0.2%); reference price with "Data by CoinGecko API". Amounts apply the
  Token-2022 scaled UI multiplier (xStocks).
- **Live results (8 Dec 2026):** 247 of the 251 most liquid Solana RWA tokens
  swept passed the $1 test buy outright; the other 4 were Ondo's $1 minimum
  (buyable at $1.10). No restricted token was found among those checked, so
  the "restricted" path is unit-tested from a real frozen-account simulation
  (PAXG account 2Ji6oZ…pwLwF) rather than a live listing.

## Tokenized-asset mints never open as memecoins; footer wording (8 Dec 2026)

- Found during the first real TSLAx buy: searching "Tesla" in the top bar
  returned TSLAx as a pool token, which opened `/token/[mint]` (meme Safety
  Score 30 red, "You sniped", no tokenized-asset checks). `/token/[mint]` now
  redirects any mint in the tokenized-asset list to `/asset/[id]`, so every
  entry point (search, pasted address, old links) gets the Quality Score,
  the buyability check and the tokenized buy sheet. The buy itself was fine.
- Site footer: "Built in Lagos. Made for the world, on Solana." (brighter)
  and one shared disclaimer (muted, smaller), also used on /how-it-works and
  in the README: "Not financial advice. Crypto and tokenized assets are high
  risk, and tokenized stocks and commodities are not the underlying assets
  themselves." (`lib/disclaimer.ts`). Checked at 320, 375, 768 and 1440px:
  no overflow, a soft shadow keeps it readable over the moonlight
  (`docs/qa/footer-*.png`).

## "Wall Street on Solana" banner; buy checks never flicker (8 Dec 2026)

- The limestone building left of the billboard tower carries a vertical LED
  banner: WALL STREET ON SOLANA, the three most traded tokenized stocks and the
  most traded gold token that passed the $1 test buy (✓, live 24h change), and
  how many tokenized assets are buyable on Solana now, with "Data by CoinGecko
  API". The facade is seen side-on, so it is narrow, right-aligned and big.
  Data comes from the app's own screener (`buyStatus=buyable`), fetched only
  while the billboard is on screen; rows flick on and a scan line sweeps (both
  off with reduced motion). Wide layouts only, like the neighbouring buildings.
- Found while building it: a token's buy check expired after 30 minutes and
  showed "checking" until re-tested, so gold briefly vanished from the feed.
  Results are now kept a day and served while a fresh check runs whenever
  they are older than their TTL (30 / 15 / 5 min): still re-tested every 30
  minutes, never flickering out.

## Real mainnet buys recorded (8 Dec 2026)

- The owner made two real $1 buys from Phantom through Tailswipe, both
  confirmed on mainnet (checked with getTransaction): TSLAx
  (59fUz834…dref5p, +0.00278992 TSLAx) and SPCX (ny7gEjTX…hkEKj, +0.007598
  SPCX), paid in SOL. Listed in the README under "How Solana is used". Both
  are stocks; the planned XAUT0 (commodity) buy is optional. The owner chose
  to publish them knowing a signature reveals the paying wallet's address.
- 8 Dec 2026, later: the owner also bought $2 of XAUT0 (gold) through the
  tokenized buy sheet (3nRYA1vN…mAHvz, +0.000484 XAUT0, gasless: Jupiter paid
  the fee). Its success screen had no "You received" line because CoinGecko
  has no decimals for XAUT0; rows now fall back to the mint's own decimals,
  read during the buy check.

## Pre-submission audit fixes (9 Dec 2026)

A full audit against the hackathon rules, the original brief and later
instructions. The owner approved every fix below.

- **Analyst filters looked dead.** They did filter, but the table is sorted by
  volume, so "Vol ≥ $1M" kept the same top rows and only the small count
  changed. Some menu options (Issuer restricted, No Solana market, Checking)
  match nothing today, and the issuer counts included hidden high-risk tokens
  (xStocks said 417, picking it listed 105).
  - Now the server returns facet counts (`facetCounts` in
    `lib/assets/query.ts`). For each menu, rows are filtered by every _other_
    filter, then counted per option, so "Liq ≥ $1M (21)" is exactly what
    picking it lists.
  - Options that would show nothing are disabled. An active filter is
    highlighted, and "Clear filters" appears.
  - Unit tests check that each count equals the real result. An e2e test
    covers counts, disabled options, the highlight and clearing.
- **Phone overflow at 375px:** the token page's Buy button was cut off (the
  action row now wraps), and the endpoint list on /how-it-works pushed the page
  sideways (long paths now break).
- **Fresh servers (Vercel):** buy checks now run inside `after()`
  (`lib/rwa/background.ts`), like the universe build, so they keep going after
  the response.
  - Until checks finish, the Wall Street banner fills with liquid Solana
    tokens still being checked: "…" instead of ✓, plus "… more being checked".
    It never shows an unchecked token as checked.
  - Measured on a cold production build: the banner was full within about a
    minute.
- **Disclaimer:** the swipe screen footer now uses the shared `DISCLAIMER`, the
  same wording as the site footer, /how-it-works and the README. On phones the
  attribution flows inline after it, so the footer is no taller than before.
  Page-specific notes (compare, wallet, onboarding) stay as they are.
- **README:** added screenshots, a current Mermaid architecture diagram,
  "Limitations and roadmap", a Disclaimer section and a Team section.
- **Flaky e2e found:** the RWA buy-sheet test failed whenever the US market was
  closed. The closed note takes a line, and at 375×812 the card hides its
  stats row to fit (by design). The test now pins the clock to market hours.
- **Fresh-clone check:** a clean clone with only `COINGECKO_API_KEY` installed
  in 7 s, built cleanly and served live data. On a cold start, the stock tabs
  load in about 1–2 minutes.

## Whole-category lists, real "Newest", a longer long tail (10 Dec 2026)

The owner spotted that ETFs → Newest showed "Loading tokenized stocks…" and
that the side panel's Gainers / Newest / Safest stopped at about 13 tokens.

- **Newest for tokenized assets was nearly empty.** It filtered by CoinGecko's
  `/coins/list/new`, the latest ~200 coins listed across all chains. That
  matched 0 ETFs, commodities or pre-IPO tokens and 2 stocks. An empty deck
  while the list was still building showed the loading screen, worded for
  stocks.
  - Now Newest means newest on Solana. The universe build already calls
    `tokens/multi` for each batch of 30 mints; it now adds
    `include=top_pools` (same calls, no extra cost). The oldest top pool's
    `pool_created_at` is the token's `solanaSince`.
  - Verified on a real response, saved to
    `docs/samples/tokens_multi_top_pools_etf.json`: SPYx 11 Feb 2026, QQQx
    1 May 2026, FXIon none (a market-maker token with no pool).
  - Order: dated arrivals newest first, then undated tokens CoinGecko listed
    recently, then the rest by volume (`newestOrder`, unit-tested). Every
    Newest tab is now full.
  - Analyst gains a "Newest on Solana" sort.
- **The side panel ranked only the deck** (≤ 20 loaded cards, capped at 12).
  It now asks the screener for the tab's top 50 (`solanaOnly`, the user's
  risky setting), says "Top 50 of 817 tokenized stocks", and links to the full
  list in Analyst. The deck list is the fallback while it loads.
  - Newest shows arrival time at a useful precision: "2h ago", "6d ago", then
    "Since Feb 2026".
- **Memes: 42 → about 200.** The screener and side panel read only page 1 of
  Trending, Fresh and Safer.
  - They now read pages 1–5 of each from the cache and warm missing ones in
    the background (`warmPagesInOrder`).
  - It runs one page every 5 s (a page is about 20 calls, mostly cached token
    infos) and waits 15 s after any 429, so users go first. This was found
    when a cold start, two local servers and the full warm-up together hit the
    plan's 500/min.
- **Loading text** names the tab: "Loading tokenized ETFs…" and so on. Analyst
  says "tokenized assets".
- **Result after a full rebuild:** 1,617 assets in total. Visible on Solana
  (high-risk hidden by default): 820 stocks, 138 ETFs, about 90 memes plus
  about 115 high-risk, 6 commodities and 13 pre-IPO tokens counting high-risk.

## Buy amounts: no flat cap, local currency, limits shown inline (10 Dec 2026)

The owner saw "Enter between $0.01 and $100" for a $1,000 buy, and found the
custom field was always in dollars while the sheet showed euros.

- **Removed the flat $100 cap** for green and yellow tokens. High-risk (red)
  tokens keep a $100 maximum, checked in the sheet and again on the server
  (`risk=red` on `/api/swap/order`). Blinks keep $100 (`BLINK_MAX_USD`):
  strangers open them, with none of the sheet's checks.
- **Limits, in order, each with its own message under the field**
  (`checkAmount` in `lib/swap/amount.ts`):
  1. invalid
  2. below the $1 minimum ("Minimum is €0.93")
  3. the red cap
  4. over what the wallet can spend after fees and rent (SOL keeps 0.003
     back), with a "Max: €X" chip and "Buy max (€X)"
  5. over 3% price impact
  6. above $500, which needs a second tap ("You're buying €X of SPY.
     Confirm?")
- **Largest size under 3% impact:** `/api/swap/max` bisects Jupiter quotes
  geometrically between $1 and the amount that failed. It stops within 10%
  or after 8 steps, spaces quotes 1.1 s apart keyless, caches 60 s per asset
  and pay token, and shares concurrent searches. The 3% rule now applies to
  every token, not only tokenized assets. Jupiter `priceImpact` is in
  percentage points (see the Jupiter samples).
- **Never silent:** the amount is never clamped. Buy shows exactly what was
  typed ("Buy €1,000.50 of SPY") or is disabled with the reason ("Add SOL to
  continue", "Too large for this market").
- **Currency:** the field and presets use the display currency. Presets are
  USD 1 / 5 / 10, converted and rounded _up_ to two significant figures
  (never below the USD value).
  - `parseAmount` handles "1,000", "1.000,50", "€120", "₦150,000" and
    "0.250". It's unit-tested; €120 is 120.
  - Local → USD uses CoinGecko rates. USD → lamports / USDC units happens
    only when the quote is planned.

## One resolveAsset(mint), grouped search, full names (10 Dec 2026)

- **Bug:** USO (an oil ETF) opened as a memecoin ("High risk 30", Raydium pool
  name). `/token/[mint]` asked the tokenized-asset index, which lives in server
  memory and takes 12–19 min to build. On a cold or partial index the answer
  was "not found", so the page fell through to the meme page.
- **Fix: `resolveAsset(mint)`** (`lib/rwa/resolveAsset.ts`; the pure core is
  `lib/rwa/resolveMint.ts`). Every way of opening a token by address goes
  through it: feed cards, the ticker, the watchlist, wallet lists, shared links
  and pasted mints all land on `/token/[mint]`, and search uses it too. It
  checks, in order:
  1. the live index;
  2. `lib/rwa/knownMints.json`, a committed snapshot of all 1,103 RWA mints on
     Solana from the same CoinGecko `/rwas` index (`pnpm rwa:snapshot`
     regenerates it);
  3. while the index is incomplete, an unknown address with Ondo's vanity
     "…ondo" suffix shows "Checking this tokenized asset…" and re-checks every
     5 s. It is not guessed either way.

  The mint alone decides; a stale `?pool=` on an old link doesn't matter.
  Unit tests: TSLAx, SPY, USO and XAUT0 resolve as RWAs on a cold, partial and
  complete index; BONK resolves as a meme. e2e tests open each by address.

- **Display names drop the issuer suffix** the issuer badge already shows:
  "(Backpack Securities)", "(Ondo Tokenized Stock)", "xStock",
  "(Republic Pre-IPO)", "PreStocks", and so on (`lib/rwa/displayName.ts`). The
  patterns come from the issuer's own name (CoinGecko's issuer list), not a
  fixed list. The full CoinGecko name is kept as `rwa.fullName`; it is the
  tooltip and the "Name" row on the asset page, and search matches it.
- **No "…" on titles.** One `AssetTitle` component is used for cards, detail
  pages, the buy sheet, search, lists and Analyst tables. A long name first
  steps down one fluid size (`clamp()`), then wraps with
  `text-wrap: balance`. There is no `line-clamp` or `truncate`. On phones the
  asset page gives the title its own full-width row, and the buy sheet puts
  the score badge beside "Buy SYM", so names stay within two lines at 320px.
  Screenshots at 320 / 375 / 414 / 768 / 1024 / 1440 are in `docs/qa/names/`
  (`node e2e/manual/names-qa.mjs`).
- **Search** (`/api/search`): Tailswipe's CoinGecko-backed index (tokenized
  assets plus scored memes) and CoinGecko onchain pool search for anything
  else. Results are grouped into Memes & Long Tail · Stocks · ETFs ·
  Commodities · Pre-IPO, with filter chips and Safety or Quality badges.
  - Ranking: ticker > underlying > exact name > prefix > word > mid-word
    (mid-word only for 4+ characters). Pools under $100k are capped below
    real assets.
  - Group order: a real-world asset that matches exactly leads over a meme
    that borrowed the name ("gold" opens on Commodities; "BONK" on Memes).
  - States: no match gives "Not on Solana (yet)…"; `0x…` gives "That's an
    Ethereum-style address. Tailswipe is Solana-only."; a long non-base58
    string gives "That doesn't look like a Solana address." Both address
    messages appear instantly, without a request.
  - Placeholder: "Search anything on Solana — try …" rotates every 2.5 s
    through examples from `/api/search/examples`, offered only if the index
    has a buyable match. It is static when motion is reduced.
  - From 1024px the field is inline. Below that, a search icon opens it: at
    768px the header had squeezed the inline field to zero width.
- **Asset page layout:** two columns from 1024px (market data left, "why
  this score", other versions and venues right) in a centred 1152px / 1400px
  container next to the sidebar. Before, it was one 768px column with up to
  600px empty on each side.

## Risky switch shows one list, class switches reset the view, meme page layout (10 Dec 2026)

- **Risky = high-risk only.** Before, "Risky shown" _added_ red tokens to
  everything, so a Quality 94 stock still appeared under it. Now the swipe deck
  shows one of two lists, never a mix:
  - **Safer + caution** (default): red hidden.
  - **High-risk only**: red Safety or Quality score only.

  Details:
  - The server filters it: `/api/feed?riskyOnly=true`, with the meme pipeline
    keeping only red and the RWA rows queried with `level=red`, so paging still
    works.
  - The browser queue applies the same rule (`inView` in `lib/feed/queue.ts`).
  - The side panel's lists follow it.
  - The control is a two-option switch whose active side is filled green or
    red. While high-risk is on, a red banner says so, with "Back to safer +
    caution".
  - On phones the switch is icon-only (with screen-reader names) and the
    Stocks tabs read "Liquid" / "Movers", so the row stays on one line and the
    card keeps its height.
  - The Analyst screener keeps its own Safety-level filter.

- **Class switches reset the view.** Stocks, ETFs, Commodities and Pre-IPO
  start on Most liquid; All and Memes start on Trending. "Newest" exists in
  every tokenized-asset tab but is no longer carried from one to the next.
- **Meme token page:** same two-column desktop layout as the asset page:
  price, chart, summary, market and holders on the left; safety breakdown,
  About and addresses on the right. On phones the order is unchanged.
- **Search placeholder:** "paste an address" is its own line ("Or paste a
  Solana address"), never "…try paste an address". The line measures itself
  and steps its font down (15 → 11px) until it fits. Under 360px it reads
  "Try Tesla".
- **Titles:** a single word too long for the line (e.g. "TwoStrangers" on a
  phone card) shrinks the title instead of breaking mid-word. It is measured
  again after the web font loads.

## 2026-12-10 — Analyst lists only assets you can buy on Solana

- **What:** By default the screener API (`/api/assets`, and the CSV export)
  returns only Solana-buyable rows (`scope=buyable`). A row is in only if it
  passed the $1 test buy: Jupiter routed it, and the exact transaction passed a
  Solana simulation. Rows still waiting for their first check also stay in, but
  only if they have at least $10k of pool liquidity. They show "Checking…" and
  drop out if the test fails. Restricted, no-liquidity and not-on-Solana rows
  never appear. `scope=solana` and `scope=all` exist only for internal tools,
  such as the mint snapshot.
- **Why:** The hackathon is about Solana assets. A list that shows "Not on
  Solana" or "View only" rows is noise, and it contradicts the column.
- **Memes:** they used to be hard-coded "buyable" with a "—" cell. Now they get
  the same $1 test buy, queued by liquidity and volume (keyless Jupiter, about
  one check every 2.2s).
- **Market-hours tokens:** Jupiter confirms a route for some tokenized stocks
  and ETFs that only fills during US market hours. These show "✓ Market hours"
  rather than a plain ✓, so no one expects an instant fill at night.
- **UI:**
  - The "Buyable on Solana" filter is gone, because every row is buyable. The
    result line now reads "✓ Buyable on Solana only".
  - The Analyst high-risk toggle is the screener's own `risky=1` and is no
    longer tied to the swipe setting.
  - Phone cards show the buyable status for memes too.
- **Live cross-check:**
  - 844 rows: 776 buyable (198 of them market hours) and 68 memes still being
    checked, all with at least $10k liquidity.
  - 0 rows not on Solana, 0 restricted, 0 with no liquidity, 0 without a mint.

## 2026-12-10 — Prices in naira (NGN) by default

- **What:** Every first-time visitor sees ₦ NGN, wherever they are. Before,
  the currency was guessed from the timezone, so a judge in the US got USD.
  Once a user picks a currency, it is saved and kept. `detectCurrency` stays in
  the library but is no longer used for the default.
- **Why:** The product owner's decision: Tailswipe is built from Lagos for
  naira users. An e2e test checks that a US visitor sees ₦.

## 2026-12-10 — Removed "Show view-only assets"

- **What:** The swipe screen's "Show view-only assets" switch on the RWA tabs
  is gone. So is the "Show N view-only assets" button on a tab with nothing
  buyable; that tab now just explains why. `/api/feed` no longer takes
  `viewOnly`, so the swipe deck only ever holds assets that passed, or are
  still waiting on, the $1 Solana test buy.
- **Why:** The product owner's rule: everything in Tailswipe must be tradable
  on Solana. This matches the Analyst change earlier today.
- **Kept on purpose:** a card's disabled "Issuer restricted" / "No Solana
  market yet" state. It is a safety net for a token whose check fails after
  the feed loaded, and an e2e test still covers it.
- **Tests:** the two landing-page tests are marked `test.slow()`. The page is
  long, and its axe scan went past 45s under full-suite load.

## 2026-12-10 — The tokenized-asset build can resume on Vercel

- **Seen on the first Vercel deploy:** the build fetches 1,097 RWA details at
  about 2.5 calls/s. That's roughly 7 minutes, but Vercel stops background
  work after 300s. Each new run started from zero, so the stock, ETF and
  Analyst lists never filled.
- **Fix:**
  - RWA details are cached for 6 hours instead of 10 minutes. They hold token
    lists and mints, which rarely change; prices come from the markets list.
  - The build checks the cache before taking a pacing slot.
  - A cut-off run now resumes: the second run only fetches what's missing.
- **Also needed on Vercel:** Upstash Redis, so every serverless instance shares
  one cache and one build.

## 2026-12-10 — One RWA build and one Jupiter rate limit across Vercel instances

- **Seen on Vercel:** about 9 instances, each running its own universe build
  and its own buy-check queue. That meant duplicate CoinGecko calls and 220
  Jupiter 429s in a few minutes.
- **Fix:** a new `cache.claim(key, ttlMs)`, which is Redis `SET NX PX` (memory
  locally). Used for:
  - one universe build at a time (`rwa:build`, 300s). The other instances
    re-read the published progress, at most every 5s.
  - one buy check per mint (60s).
  - one shared Jupiter turn per check (3 × GAP_MS), so the keyless limit holds
    for the whole app, not per instance.
- **Follow-up:** stage 4 (holders and authorities for the ~400 most liquid
  tokens, plus venue counts) took about 4 minutes on its own and restarted
  from zero after each cut-off. Each result is now saved per token
  (`rwa:holders:v1:<mint>`, `rwa:venues:v1:<rwaId>`, 6h), so a cut-off build
  resumes where it stopped.
- **Follow-up 2:** the shared "Jupiter turn" kept every non-holding instance
  waiting inside `after()` until Vercel's 300s cut-off. That was about 500
  five-minute functions in 20 minutes, which would use up the Hobby plan's
  allowance. It is replaced by one buy-check worker app-wide
  (`buycheck:worker`, 90s turns). The other instances return immediately, and
  their unchecked mints are queued again by later requests.
- **Result on Vercel:** the universe build completed: 1,101 Solana tokens
  across 785 assets in 284s.

## 2026-12-10 — Watch-only demo wallet (recording only)

- **What:** `lib/demo/watch.ts` and `components/wallet/demoWatchWallet.ts` add a
  Wallet Standard wallet called "Demo (watch-only)". It connects with a real
  public address, so balances and Jupiter quotes are real. It can't sign:
  `signTransaction` always throws, and it has no `signMessage`.
- **Gate:** the wallet is on only when the build has `DEMO_WATCH=1` and a valid
  `DEMO_WATCH_ADDRESS`, and is not a Vercel build (`VERCEL` / `VERCEL_ENV`
  unset).
  - `next.config.ts` inlines the address only when the gate is open.
  - The client registers the wallet only when the address is non-empty.
  - Unit tests cover the gate and the `next.config` output.
  - Checked on real builds: a `VERCEL=1 DEMO_WATCH=1` build contains no watch
    wallet code.
- **Why:** the demo video shows the real buy flow up to the confirmation
  screen without new transactions. The proof is the existing mainnet buys
  (TSLAx, SPCX, XAUT0 on 8 Dec), opened on Solscan.

## 2026-12-10 — Redis usage cut about 250× (Upstash free limit hit); Redis Cloud supported

- **Seen:** Upstash's free 500,000 commands a month were used up within hours.
  Every cache call then failed, and the live site became slow and unstable.
  The cause was `peekRoutes`, which issued one GET per mint (about 1,100) per
  `/api/assets` request, while loading screens poll every few seconds.
- **Fix:**
  - `cache.getMany` makes one MGET per 500 keys.
  - The local memory layer keeps values for 5 minutes, not 30s.
  - Values over 256 KB stay in local memory only; the RWA universe, about
    2.6 MB, is the exception.
- **Measured locally against a real Redis 7 (Docker), after a full build:**
  - 20 requests to `/api/assets` and `/api/feed` cost 88 commands, about 4.4
    per request. Before the fix it was about 1,100 per request.
  - The store holds 12 MB.
- **Backend:** `REDIS_URL`, Redis over TCP using `redis` v5, is preferred. That
  makes Redis Cloud's free plan (Vercel Marketplace "Redis": 30 MB, no monthly
  command cap) a drop-in replacement. Upstash REST still works. If the store
  is unreachable or full, every call falls back to memory, so pages keep
  working.

## 2026-12-11 · A broken database can never slow the site down

- **Problem:** Upstash hit its 500,000-command monthly cap. Its TCP endpoint refused every
  connection, and node-redis kept reconnecting every 3 s while queuing each command, so
  `/api/feed` and `/api/assets` hung for 40+ s in production.
- **Decision:** every Redis call goes through a circuit breaker (`guarded()` in `lib/cache`):
  a 2.5 s limit per call, and one failure switches Redis off for 60 s, during which the cache
  answers from memory at once. The TCP client also has `disableOfflineQueue` and stops
  reconnecting after 3 tries, and logs one line per outage instead of one every 3 s.
- **Proof:** with `REDIS_URL` pointing at a dead port, the feed answered in 3.5 s the first
  time (live fetch), then in 5 ms. Unit tests in `lib/cache/breaker.test.ts`.
- **Still needed:** a database without a command cap (Redis Cloud free, via Vercel
  Marketplace) so the shared cache works again; until then the site runs on memory.

## 2026-12-11 · Redis Cloud replaces Upstash; one request per instance holds background work

- **Database:** Upstash (capped at 500K commands/month) is disconnected. Production now uses
  Redis Cloud free (30 MB, no monthly command cap) through `REDIS_URL`. Health reports
  `cache: "redis"`; the new deployment's logs show no cache errors.
- **Problem found after the switch:** the empty database meant a full tokenized-asset build.
  Every request that arrived during it handed the build to `after()`, so each stayed open until
  Vercel's 300 s limit: dozens of "Task timed out after 300 seconds" errors and wasted function
  time, although pages themselves answered in under a second.
- **Decision:** `keepOnce()` in `lib/rwa/background.ts`: one request per process holds the
  build (and the buy checks), and lets go at 280 s, before the limit. The build saves progress
  as it goes (cached details, stage saves), so a later request resumes it. Tests in
  `lib/rwa/background.test.ts`.
