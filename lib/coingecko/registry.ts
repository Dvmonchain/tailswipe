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
  | "search_pools";

export interface EndpointMeta {
  id: EndpointId;
  /** Display path, as shown in the "Show the API" overlay. */
  path: string;
  ttlSeconds: number;
  purpose: string;
  docs: string;
}

const DOCS = "https://docs.coingecko.com/reference";

export const ENDPOINTS: Record<EndpointId, EndpointMeta> = {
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
    path: "/onchain/networks/solana/tokens/{mint}/top_holders",
    ttlSeconds: 600,
    purpose: "Top holders on the detail page",
    docs: `${DOCS}/top-token-holders-token-address`,
  },
  wallet_pnl: {
    id: "wallet_pnl",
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
};

/** UI section → endpoints that power it. */
export const UI_SECTIONS = {
  "feed.trending": ["trending_pools", "token_info"],
  "feed.fresh": ["megafilter", "new_pools", "token_info"],
  "feed.safer": ["megafilter", "token_info"],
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
  watchlist: ["tokens_multi", "exchange_rates"],
} as const satisfies Record<string, readonly EndpointId[]>;

export type UiSection = keyof typeof UI_SECTIONS;
