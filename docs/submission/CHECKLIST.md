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
- [x] Tests: 212 unit tests; 65 e2e tests at 375px and 1440px with axe
      accessibility checks; production build passes.
- [x] Drafts written: demo script, X post, Earn text (this folder).

## Your steps

1. [ ] **Pick a license.** None is set; MIT is common for hackathons. Tell me
       and I'll add the file.
2. [ ] **Push to GitHub** (public repo): `git remote add origin …` then
       `git push -u origin main`.
3. [ ] **Deploy to Vercel**, following [docs/DEPLOY.md](../DEPLOY.md). Then
       check `/api/health` shows `"coingecko": true`. Adding Upstash Redis
       (free) is recommended.
4. [ ] **Real $1 buys on the live site:** one meme and one tokenized stock.
       Tell me first; I'll walk you through exactly what happens. Confirm
       each on Solscan and in My Snipes.
   - [ ] Run `BASE_URL=https://<your-app> pnpm test:live` against the
         deployment.
5. [ ] **Test a Blink:** use Copy Blink link on a green token, open it, and
       optionally do a $1 Blink buy.
6. [ ] **Optional:** register the domain with Dialect so X shows Blink buttons
       inside posts.
7. [ ] **Record the demo** using [DEMO_SCRIPT.md](DEMO_SCRIPT.md). Keep it
       under 3:00 and upload it (YouTube unlisted or Loom).
8. [ ] **Fill in the placeholders:** live URL and video link in README.md,
       X_POST.md and EARN_SUBMISSION.md.
9. [ ] **Post on X**, tagging @coingecko_api and @superteam.
10. [ ] **Submit on Superteam Earn** with the text from
        [EARN_SUBMISSION.md](EARN_SUBMISSION.md).
11. [ ] After submitting: open every link in a private window (app, video,
        repo, post).

## If something breaks on the day

- **Feed "cooling down":** CoinGecko rate limit. Wait 30–60 s. Adding Upstash
  Redis on Vercel shares the cache across instances.
- **Balances fail:** the public Solana RPC is rate-limited. Set
  `SOLANA_RPC_URL` to a free Helius or Triton endpoint.
- **Swap errors:** the app shows a plain-English reason, and nothing is spent
  unless Solscan shows a confirmed transaction.
