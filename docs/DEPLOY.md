# Deploying Tailswipe to Vercel

About 10 minutes. You need a GitHub account, a Vercel account and your
CoinGecko **Pro** API key (any paid plan).

Vercel plan: the free Hobby plan works. Some API routes keep building the
tokenized-asset data for up to 300 s after they answer. That's allowed on
Hobby with Fluid Compute, which is on by default for new projects. If a
function times out, check **Settings → Functions** and confirm Fluid Compute
is on.

## 1. Push the code to GitHub

Create an empty repository on GitHub, then from the project folder:

```bash
git remote add origin https://github.com/<you>/tailswipe.git
git push -u origin main
```

`.env.local` is git-ignored, so your keys never leave your machine this way.

## 2. Import the project in Vercel

1. Go to <https://vercel.com/new> and pick the `tailswipe` repository.
2. Vercel detects Next.js and pnpm automatically. Leave the build settings at
   their defaults.
3. Before clicking **Deploy**, open **Environment Variables** (step 3).

## 3. Environment variables

Paste values straight into Vercel's form. Never commit them or share them in
chat.

| Variable                                              | Required?       | What it does                                                                                                                                                                                                 |
| ----------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `COINGECKO_API_KEY`                                   | **Yes**         | CoinGecko Pro API key. All market, onchain, tokenized-asset and safety data.                                                                                                                                 |
| `NEXT_PUBLIC_APP_URL`                                 | Recommended     | Your production URL, e.g. `https://tailswipe.vercel.app`. Used for share links and social previews. On Vercel it defaults to the project's production domain.                                                |
| `JUPITER_API_KEY`                                     | No              | Higher Jupiter rate limits. Swaps work keyless.                                                                                                                                                              |
| `SOLANA_RPC_URL`                                      | No              | A private RPC (Helius, Triton…) for wallet balances. Defaults to the public mainnet RPC, which is rate-limited.                                                                                              |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | **Recommended** | Shared cache across serverless instances: the tokenized-asset universe is built once and shared, instead of once per instance. It also keeps synced watchlists. Without them each instance caches in memory. |
| `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL`               | No              | AI-written card summaries. Without a key, the built-in template summaries are used.                                                                                                                          |
| `ADMIN_SECRET`                                        | No              | Protects `GET /api/admin/rwa/refresh` (forces a tokenized-asset rebuild). The route is disabled when unset.                                                                                                  |

Leave `SERVER_PREFETCH` unset: it's a test-only switch.

### Optional: Upstash Redis

1. In Vercel: **Storage → Marketplace → Upstash → Redis → Create**, and connect
   it to the project. Vercel adds the connection variables for you. The app
   accepts both `KV_REST_API_URL` / `KV_REST_API_TOKEN` (the integration's
   names) and `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`.
2. Redeploy.

## 4. Deploy and check

1. Click **Deploy** and wait for the build (about 1–2 minutes).
2. Open `https://<your-app>/api/health`. It should show `"coingecko": true`.
   It only ever returns true/false flags, never key values.
3. Open `/swipe`: cards should appear immediately. Open `/analyst`. On the
   very first visit the tokenized assets take about 20 seconds to load.
4. From your computer, run the live check against the deployment:
   `BASE_URL=https://<your-app> pnpm test:live`. All steps should pass.
5. In **Settings → Domains**, copy the final URL into `NEXT_PUBLIC_APP_URL` if
   you hadn't set it, then **Redeploy**.

## 5. Before the real $1 buys

- Use a wallet holding at least ~$3 of SOL (the $1 meme buy, network fees and
  a small reserve Tailswipe keeps for fees) and ~$2 of USDC for the $1
  tokenized-stock buy.
- Tokenized US stocks route best during US market hours (14:30–21:00 UTC,
  Monday to Friday).
- On a phone, open the site inside Phantom's or Solflare's in-app browser. On
  Android Chrome, the Mobile Wallet Adapter works directly.

## Troubleshooting

- **Feed shows "cooling down":** CoinGecko rate limit. It retries on its own.
  Upstash Redis helps by sharing the cache across instances.
- **"Couldn't load balances":** the public Solana RPC is rate-limited. Set
  `SOLANA_RPC_URL` to a private endpoint.
- **Changed an environment variable?** Vercel only applies it after a
  **Redeploy**.
