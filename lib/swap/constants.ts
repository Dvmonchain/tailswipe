/** Client-safe swap constants. */

export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDC_DECIMALS = 6;

export type PayToken = "SOL" | "USDC";
export const PAY_MINT: Record<PayToken, string> = { SOL: SOL_MINT, USDC: USDC_MINT };

export const BUY_PRESETS_USD = [1, 5, 10] as const;
/** Hard cap, enforced again on the server. */
export const MAX_BUY_USD = 100;
/** Server tolerance on the USD cap (SOL price can move between quote and order). */
export const MAX_BUY_TOLERANCE = 1.05;

/**
 * SOL kept back when paying with SOL: covers the new token account's rent
 * (~0.00204 SOL), network + priority fees, and keeps the wallet above the
 * rent-exempt minimum (~0.00089 SOL). See docs/DECISIONS.md D20.
 */
export const SOL_RESERVE_LAMPORTS = 3_000_000;

export const solscanTx = (sig: string) => `https://solscan.io/tx/${sig}`;
export const solscanAccount = (addr: string) => `https://solscan.io/account/${addr}`;
