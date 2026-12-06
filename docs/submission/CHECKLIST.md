# Submission checklist

**Deadline:** Superteam Earn, **15 Dec 2026, 23:59 UTC**. Aim to submit on
**14 Dec**.

## Done (verified 6 Dec)

- [x] Works from the README with only `COINGECKO_API_KEY`. Verified on a fresh
      clone: all feeds, token page, chart, quotes, pages and Blink return 200,
      with template summaries.
- [x] README has setup, the `.env.example` section, "How CoinGecko API is used"
      and "How Solana is used".
- [x] "Data by CoinGecko API" attribution on every screen that shows CoinGecko
      data (cards, token page, wallet check, landing, Blink).
- [x] Wallet connect and the swap flow, tested end to end with a fake wallet
      and mocked Jupiter (e2e).
- [x] Guardrails:
  - [x] the user always confirms in their wallet
  - [x] $100 cap, enforced on the server
  - [x] red tokens hidden by default, and buying one needs an extra
        confirmation
  - [x] SOL balance check with "Add SOL" help
  - [x] Quick mode for green tokens only
- [x] No secrets in git or client code (scanned before each commit).
- [x] Tests: 118 unit tests, 31 e2e tests. Lighthouse 99–100.
- [x] Drafts written: demo script, X post, Earn text (this folder).

## Your steps

1. [ ] **Pick a license.** None is set; MIT is common for hackathons. Tell me
       and I'll add the file.
2. [ ] **Push to GitHub** (public repo): `git remote add origin …` then
       `git push -u origin main`.
3. [ ] **Deploy to Vercel**, following [docs/DEPLOY.md](../DEPLOY.md). Then
       check `/api/health` shows `"coingecko": true`.
4. [ ] **Real $1 swap on the live site.** Tell me first; I'll walk you through
       exactly what happens. Confirm it on Solscan and in My Snipes.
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
