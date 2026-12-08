/**
 * Endpoint registry: the single source of truth mapping each UI section to the
 * CoinGecko endpoint that powers it. Drives cache TTLs on the server and the
 * "Show the API" overlay on the client. Safe to import anywhere (no secrets).
 */

export type EndpointId =
  | "trending_pools"
  | "new_pools"
  | "megafilter"
  | "token_info"
  | "tokens_multi"
  | "pool_detail"
  | "ohlcv"
  | "top_holders"
  | "wallet_pnl"
  | "sol_price"
  | "exchange_rates"
  | "search_pools"
  | "top_pools"
  | "onchain_simple_price"
  // Expansion: real-world assets and Analyst mode
  | "rwa_markets"
  | "rwa_detail"
  | "rwa_tickers"
  | "rwa_market_chart"
  | "rwa_issuers"
  | "coins_markets"
  | "coin_detail"
  | "coin_market_chart"
  | "coins_megafilter"
  | "token_pools"
  | "global"
  | "global_defi"
  | "global_market_cap_chart"
  | "fear_greed_chart";

export interface EndpointMeta {
  id: EndpointId;
  /** Display path, as shown in the "Show the API" overlay. */
  path: string;
  ttlSeconds: number;
  purpose: string;
  docs: string;
  /**
   * "paid": not on the free Demo plan (per docs.coingecko.com, checked 8 Dec 2026). On a Demo key
   * the client never calls it and the UI shows the "Available with CoinGecko Pro/Analyst plan" note.
   */
  plan?: "paid";
}

const DOCS = "https://docs.coingecko.com/reference";

export const ENDPOINTS: Record<EndpointId, EndpointMeta> = {
  onchain_simple_price: {
    id: "onchain_simple_price",
    path: "/onchain/simple/networks/solana/token_price/{addresses}",
    ttlSeconds: 30,
    purpose: "Live watchlist and snipe prices on the free Demo plan",
    docs: `${DOCS}/onchain-simple-price`,
  },
  top_pools: {
    id: "top_pools",
    path: "/onchain/networks/solana/pools?sort=h24_volume_usd_desc",
    ttlSeconds: 120,
    purpose: "Safer picks on the free Demo plan (filtered locally)",
    docs: `${DOCS}/top-pools-network`,
  },
  trending_pools: {
    id: "trending_pools",
    path: "/onchain/networks/solana/trending_pools",
    ttlSeconds: 60,
    purpose: "Trending feed",
    docs: `${DOCS}/trending-pools-network`,
  },
  new_pools: {
    id: "new_pools",
    path: "/onchain/networks/solana/new_pools",
    ttlSeconds: 30,
    purpose: "Fresh feed (with “Show risky tokens” on)",
    docs: `${DOCS}/latest-pools-network`,
  },
  megafilter: {
    id: "megafilter",
    plan: "paid",
    path: "/onchain/pools/megafilter?networks=solana",
    ttlSeconds: 60,
    purpose: "Fresh feed (default) and Safer picks",
    docs: `${DOCS}/pools-megafilter`,
  },
  token_info: {
    id: "token_info",
    path: "/onchain/networks/solana/tokens/{mint}/info",
    ttlSeconds: 600,
    purpose: "Safety inputs: GT score, authorities, holders",
    docs: `${DOCS}/token-info-contract-address`,
  },
  tokens_multi: {
    id: "tokens_multi",
    plan: "paid",
    path: "/onchain/networks/solana/tokens/multi/{mints}",
    ttlSeconds: 60,
    purpose: "Batch live prices for My Snipes",
    docs: `${DOCS}/tokens-data-contract-addresses`,
  },
  pool_detail: {
    id: "pool_detail",
    path: "/onchain/networks/solana/pools/{pool}",
    ttlSeconds: 60,
    purpose: "Token detail: pool stats",
    docs: `${DOCS}/pool-address`,
  },
  ohlcv: {
    id: "ohlcv",
    path: "/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}",
    ttlSeconds: 120,
    purpose: "Sparkline and price chart",
    docs: `${DOCS}/pool-ohlcv-contract-address`,
  },
  top_holders: {
    id: "top_holders",
    plan: "paid",
    path: "/onchain/networks/solana/tokens/{mint}/top_holders",
    ttlSeconds: 600,
    purpose: "Top holders on the detail page",
    docs: `${DOCS}/top-token-holders-token-address`,
  },
  wallet_pnl: {
    id: "wallet_pnl",
    plan: "paid",
    path: "/onchain/wallets/{address}/pnl?networks=solana",
    ttlSeconds: 60,
    purpose: "Wallet PnL",
    docs: `${DOCS}/wallet-pnl`,
  },
  sol_price: {
    id: "sol_price",
    path: "/onchain/simple/networks/solana/token_price/{SOL}",
    ttlSeconds: 30,
    purpose: "SOL price for USD → lamports",
    docs: `${DOCS}/onchain-simple-price`,
  },
  search_pools: {
    id: "search_pools",
    path: "/onchain/search/pools?network=solana",
    ttlSeconds: 60,
    purpose: "Search by name, symbol or address",
    docs: `${DOCS}/search-pools`,
  },
  exchange_rates: {
    id: "exchange_rates",
    path: "/exchange_rates",
    ttlSeconds: 600,
    purpose: "USD → local currency",
    docs: `${DOCS}/exchange-rates`,
  },
  rwa_markets: {
    id: "rwa_markets",
    path: "/rwas/markets",
    ttlSeconds: 300,
    purpose: "Tokenized stocks, ETFs and commodities: price, market cap, volume",
    docs: `${DOCS}/rwas-markets`,
  },
  rwa_detail: {
    id: "rwa_detail",
    path: "/rwas/{id}?tokens=true&tokenized_market_data=true",
    ttlSeconds: 600,
    purpose: "Which tokens track an asset, their issuers and Solana mints",
    docs: `${DOCS}/rwas-id`,
  },
  rwa_tickers: {
    id: "rwa_tickers",
    plan: "paid",
    path: "/rwas/{id}/tickers",
    ttlSeconds: 300,
    purpose: "Where a tokenized asset trades (venues)",
    docs: `${DOCS}/rwas-id-tickers`,
  },
  rwa_market_chart: {
    id: "rwa_market_chart",
    plan: "paid",
    path: "/rwas/{id}/market_chart",
    ttlSeconds: 300,
    purpose: "Long-range price chart for tokenized assets",
    docs: `${DOCS}/rwas-id-market-chart`,
  },
  rwa_issuers: {
    id: "rwa_issuers",
    path: "/rwas/issuers/list",
    ttlSeconds: 21_600,
    purpose: "Recognised issuers (Quality score, badges, filters)",
    docs: `${DOCS}/rwas-issuers-list`,
  },
  coins_markets: {
    id: "coins_markets",
    path: "/coins/markets?category={category}",
    ttlSeconds: 300,
    purpose: "Pre-IPO tokens and category screens",
    docs: `${DOCS}/coins-markets`,
  },
  coin_detail: {
    id: "coin_detail",
    path: "/coins/{id}",
    ttlSeconds: 3_600,
    purpose: "Solana mint and decimals for a token",
    docs: `${DOCS}/coins-id`,
  },
  coin_market_chart: {
    id: "coin_market_chart",
    path: "/coins/{id}/market_chart?days={days}",
    ttlSeconds: 300,
    purpose: "Price chart of one tokenized stock, ETF or commodity token",
    docs: `${DOCS}/coins-id-market-chart`,
  },
  coins_megafilter: {
    id: "coins_megafilter",
    plan: "paid",
    path: "/coins/megafilter?asset_platform_id=solana",
    ttlSeconds: 300,
    purpose: "Analyst screener: Solana coins by category and metrics",
    docs: `${DOCS}/coins-megafilter`,
  },
  token_pools: {
    id: "token_pools",
    path: "/onchain/networks/solana/tokens/{mint}/pools",
    ttlSeconds: 300,
    purpose: "Solana liquidity for a token",
    docs: `${DOCS}/top-pools-contract-address`,
  },
  global: {
    id: "global",
    path: "/global",
    ttlSeconds: 300,
    purpose: "Market strip: total crypto market cap and fear & greed",
    docs: `${DOCS}/crypto-global`,
  },
  global_defi: {
    id: "global_defi",
    path: "/global/decentralized_finance_defi",
    ttlSeconds: 300,
    purpose: "Market strip: DeFi market cap",
    docs: `${DOCS}/global-defi`,
  },
  global_market_cap_chart: {
    id: "global_market_cap_chart",
    plan: "paid",
    path: "/global/market_cap_chart",
    ttlSeconds: 900,
    purpose: "Market strip: market cap trend",
    docs: `${DOCS}/global-market-cap-chart`,
  },
  fear_greed_chart: {
    id: "fear_greed_chart",
    plan: "paid",
    path: "/global/fear_and_greed_chart",
    ttlSeconds: 900,
    purpose: "Market strip: fear & greed history",
    docs: `${DOCS}/global-fear-and-greed-chart`,
  },
};

/** UI section → endpoints that power it. */
export const UI_SECTIONS = {
  "feed.trending": ["trending_pools", "token_info"],
  "feed.fresh": ["megafilter", "new_pools", "trending_pools", "token_info"],
  "feed.safer": ["megafilter", "top_pools", "token_info"],
  "feed.movers": ["rwa_markets", "rwa_detail", "coins_markets", "tokens_multi"],
  "feed.liquid": ["rwa_markets", "rwa_detail", "tokens_multi"],
  "feed.newest": ["rwa_markets", "rwa_detail", "coins_markets"],
  "rwa.card": ["rwa_markets", "coins_markets", "tokens_multi", "rwa_issuers"],
  "rwa.chart": ["coin_market_chart", "rwa_market_chart"],
  "rwa.detail": ["rwa_detail", "coin_detail", "rwa_issuers", "tokens_multi"],
  "rwa.venues": ["rwa_tickers"],
  "analyst.screener": ["rwa_markets", "rwa_detail", "coins_markets", "tokens_multi", "trending_pools", "megafilter", "token_info"],
  "analyst.market": ["global", "global_defi", "global_market_cap_chart", "rwa_markets"],
  "card.price": ["trending_pools", "exchange_rates"],
  "card.safety": ["token_info"],
  "card.sparkline": ["ohlcv"],
  "detail.chart": ["ohlcv"],
  "detail.stats": ["pool_detail"],
  "detail.safety": ["token_info", "pool_detail"],
  "detail.holders": ["top_holders"],
  "wallet.snipes": ["tokens_multi", "exchange_rates"],
  "wallet.pnl": ["wallet_pnl"],
  "wallet.risk": ["wallet_pnl", "token_info"],
  "swap.amount": ["sol_price", "exchange_rates"],
  search: ["search_pools"],
  watchlist: ["tokens_multi", "onchain_simple_price", "exchange_rates"],
} as const satisfies Record<string, readonly EndpointId[]>;

export type UiSection = keyof typeof UI_SECTIONS;
