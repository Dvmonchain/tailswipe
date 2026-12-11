# Submission checklist

**Deadline:** Superteam Earn, **15 Dec 2026, 23:59 UTC**. Aim to submit on
**14 Dec**.

## Done (verified 8 Dec)

- [x] Runs fully on the CoinGecko **Pro API**: no demo or mock data in the app.
      `pnpm test:live` passes 34/34 steps on our Analyst key.
- [x] README covers setup, environment variables, "How CoinGecko API is used"
      (with Paid marks on endpoints), "How Solana is used", how the scores
      work, eligibility and testing.
- [x] "Data by CoinGecko API" attribution and the Show the API tags on every
      view, including Analyst, compare and the heatmap. The CSV export's first
      line credits CoinGecko.
- [x] Swipe for memes and tokenized assets; Analyst P0 (screener, market
      strip, watchlist, detail charts) and P1 (compare, CSV export, heatmap).
- [x] Wallet connect and swap flows tested end to end with a fake wallet and
      mocked Jupiter (e2e).
- [x] Guardrails:
  - [x] the user always confirms in their wallet
  - [x] $100 cap, enforced on the server
  - [x] red tokens hidden by default, and buying one needs an extra
        confirmation
  - [x] SOL balance check with "Add SOL" help
  - [x] Quick mode for green tokens only
  - [x] eligibility notice on tokenized stocks
  - [x] market-hours lock when no route is available
- [x] No secrets in git or client code.
- [x] Tests: 341 unit tests; 122 e2e tests at 375px and 1440px with axe
      accessibility checks; production build passes.
- [x] Earn submission text written (this folder). X post drafts are kept out of the repo.

## Your steps

1. [x] **License:** MIT (added 8 Dec).
2. [x] **Pushed to GitHub** (public repo, 8 Dec).
3. [x] **Deploy to Vercel**, following [docs/DEPLOY.md](../DEPLOY.md). Then
       check `/api/health` shows `"coingecko": true`. Live at https://tailswipe.vercel.app
       with a Redis Cloud (free) cache.
4. [ ] **Real $1 buys on the live site:** one meme and one tokenized stock.
       Tell me first; I'll walk you through exactly what happens. Confirm
       each on Solscan and in My Snipes.
   - [x] Run `BASE_URL=https://tailswipe.vercel.app pnpm test:live` against
         the deployment (34/34 passed, 11 Dec).
5. [ ] **Test a Blink:** use Copy Blink link on a green token, open it, and
       optionally do a $1 Blink buy.
6. [ ] **Optional:** register the domain with Dialect so X shows Blink buttons
       inside posts.
7. [ ] **Upload the demo** (2:41, recorded 11 Dec) to YouTube as public or
       unlisted.
8. [ ] **Fill in the placeholders:** video link and X post link in README.md
       and EARN_SUBMISSION.md.
9. [ ] **Post on X**, tagging @coingecko_api and @superteam.
10. [ ] **Submit on Superteam Earn** with the text from
        [EARN_SUBMISSION.md](EARN_SUBMISSION.md).
11. [ ] After submitting: open every link in a private window (app, video,
        repo, post).

## If something breaks on the day

- **Feed "cooling down":** CoinGecko rate limit. Wait 30–60 s. Adding
  Redis on Vercel shares the cache across instances.
- **Balances fail:** the public Solana RPC is rate-limited. Set
  `SOLANA_RPC_URL` to a free Helius or Triton endpoint.
- **Swap errors:** the app shows a plain-English reason, and nothing is spent
  unless Solscan shows a confirmed transaction.
