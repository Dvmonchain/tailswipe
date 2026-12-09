# Tailswipe demo video script (target 2:45, hard limit 3:00)

**Setup before recording**

- Use the **deployed URL**.
  - Phone parts: a real phone, or Chrome DevTools in phone mode at 390×844.
  - Analyst parts: a desktop window at 1440 wide.
- Use Phantom with about **$4 of SOL and $2 of USDC**: $1 for the meme buy
  and $1 for the tokenized-stock buy.
- Do a practice run 10 minutes before recording, so the RWA universe and
  CoinGecko caches are warm and everything loads instantly.
- Start the phone part in a fresh browser profile so the intro shows. Set the
  currency to your own (for example NGN).
- **Record during US market hours** (14:30–21:00 UTC, Monday to Friday) so the
  tokenized-stock buy has live routes. Outside those hours the app correctly
  pauses some stock buys.
- Turn off notifications. Add captions: many judges watch muted.

| Time      | Screen                                                                                                                       | Voiceover                                                                                                                                                                                                                                                        |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:10 | Landing page, live card preview                                                                                              | "Thousands of new Solana tokens appear every day, and now real stocks are on Solana too. Tailswipe makes that whole long tail swipeable, and safer."                                                                                                             |
| 0:10–0:25 | **Start swiping** → intro → Memes deck                                                                                       | "Every card is built from CoinGecko's Pro API: a plain-English summary, a green, yellow or red Safety Score, and prices in my currency, naira here."                                                                                                             |
| 0:25–0:45 | Swipe left once; swipe up for details                                                                                        | "Swipe left to skip, up for the breakdown. Six weighted factors, like GeckoTerminal score, liquidity, age and holder concentration. Hard red flags cap the score at 30."                                                                                         |
| 0:45–1:05 | Connect Phantom → swipe right on a green meme → **Buy $1** → approve → confetti → Solscan                                    | "Swipe right to buy. Live Jupiter quote, price impact and fee, and I approve in my own wallet. Tailswipe never holds my keys. That's a real one-dollar buy on mainnet."                                                                                          |
| 1:05–1:30 | Tap **Stocks** → a Tesla xStock card (issuer, tracking, market open) → swipe right → USDC preselected → **Buy $1** → approve | "Now tokenized stocks. This is Tesla from xStocks: the issuer, how closely it tracks the market average, Solana liquidity and US market hours, with a Quality Score instead of Safety. One dollar in USDC, and I own a slice of a Tesla token."                  |
| 1:30–1:40 | Toggle **Show the API** (`</>`)                                                                                              | "Show the API labels each part of the screen with its CoinGecko endpoint: RWA markets, megafilter, tokens multi, OHLCV."                                                                                                                                         |
| 1:40–2:00 | Desktop: **Analyst**. Market strip → **Stocks**, **Green only**, sort by **24h vol**                                         | "Analyst mode is a screener of every Solana asset, about 1,450 of them: market cap, Solana liquidity, holders, score, issuer, and whether it's tradable. Above it, the market strip: global and DeFi market cap, fear and greed, and the tokenized-stock total." |
| 2:00–2:15 | Compare TSLAX + COINX → **Compare 2** → move across the chart                                                                | "Pick up to three assets to compare on one percentage scale, with every figure side by side."                                                                                                                                                                    |
| 2:15–2:25 | Back → **Export CSV** → open the file, first line visible                                                                    | "Export any filtered view to CSV, credited to CoinGecko with a timestamp."                                                                                                                                                                                       |
| 2:25–2:37 | Scroll to the **heatmap**; hover Tokenized Stock; click it → screener                                                        | "And a category heatmap. We even caught CoinGecko's category figure jumping 131% when coins joined a category, so we recompute it from the coins themselves."                                                                                                    |
| 2:37–2:45 | End card: logo, URL, "Data by CoinGecko API"                                                                                 | "Tailswipe: swipe the long tail of Solana. Built on the CoinGecko API, Jupiter and Solana."                                                                                                                                                                      |

**Tips**

- Keep both real buys at $1, and show the wallet approval screens clearly.
  Judges want to see real onchain transactions.
- If a card loads slowly, cut it in editing. Never speed up a wallet approval.
- If the stock buy shows "Market hours", pick another stock card marked
  "Jupiter" or record later in market hours. Don't fake it.
