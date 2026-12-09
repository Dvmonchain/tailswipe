/** Anonymous product events. Counts only: no wallet addresses, IPs or user ids are stored. */
export const CLIENT_EVENTS = [
  "swipe_skip",
  "swipe_buy",
  "details_open",
  "token_page",
  "wallet_connect",
  "wallet_check",
  "share",
  "quick_buy",
  "api_overlay_on",
  "asset_class_switch",
  "asset_page",
  "swipe_save_viewonly",
] as const;

/** Recorded by the server itself (trustworthy). */
export const SERVER_EVENTS = [
  "feed_served",
  "quote",
  "swap_success",
  "swap_failed",
  "blink_view",
  "blink_tx",
] as const;

export type ClientEvent = (typeof CLIENT_EVENTS)[number];
export type ServerEvent = (typeof SERVER_EVENTS)[number];
export type EventName = ClientEvent | ServerEvent;

export const EVENT_LABELS: Record<EventName, string> = {
  swipe_skip: "Cards skipped",
  swipe_buy: "Buy sheets opened",
  swipe_save_viewonly: "View-only assets saved",
  details_open: "Details opened",
  token_page: "Token pages viewed",
  wallet_connect: "Wallets connected",
  wallet_check: "Wallets checked",
  share: "Tokens shared",
  quick_buy: "Quick buys started",
  api_overlay_on: "“Show the API” turned on",
  asset_class_switch: "Asset-class tabs switched",
  asset_page: "Tokenized-asset pages viewed",
  feed_served: "Feed pages served",
  quote: "Jupiter quotes",
  swap_success: "Swaps completed",
  swap_failed: "Swaps failed",
  blink_view: "Blinks viewed",
  blink_tx: "Blink buys prepared",
};

export interface StatsResponse {
  totals: Partial<Record<EventName, number>>;
  last7d: Partial<Record<EventName, number>>;
  storage: "redis" | "memory";
  generatedAt: string;
}
