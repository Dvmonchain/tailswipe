import { z } from "zod";

/**
 * Solana addresses are base58-encoded 32-byte public keys: 32–44 characters
 * from the base58 alphabet (no 0, O, I, l). Cheap check usable on client and
 * server; routes that move money also round-trip through PublicKey.
 */
export const BASE58_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export const isSolanaAddress = (s: string) => BASE58_ADDRESS.test(s);

export const SolanaAddressSchema = z.string().trim().regex(BASE58_ADDRESS, "must be a valid Solana address");
