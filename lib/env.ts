import "server-only";
import { z } from "zod";

/**
 * Server environment, validated once. Only COINGECKO_API_KEY is required for
 * the app to be useful; everything else degrades gracefully. Never log values.
 */
const emptyToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optionalString = z.preprocess(emptyToUndefined, z.string().trim().optional());

const schema = z.object({
  COINGECKO_API_KEY: optionalString,
  /** Optional. Protects /api/admin/*; when unset those routes are disabled. */
  ADMIN_SECRET: optionalString,
  JUPITER_API_KEY: optionalString,
  ANTHROPIC_API_KEY: optionalString,
  ANTHROPIC_MODEL: z.preprocess(emptyToUndefined, z.string().trim().default("claude-haiku-5-5")),
  SOLANA_RPC_URL: z.preprocess(
    emptyToUndefined,
    z.string().url().default("https://api.mainnet-beta.solana.com"),
  ),
  UPSTASH_REDIS_REST_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  UPSTASH_REDIS_REST_TOKEN: optionalString,
  /** Redis over TCP (e.g. Redis Cloud via Vercel Marketplace). Preferred over Upstash REST when set. */
  REDIS_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
  /**
   * Public wallet address used as the buyer when test-simulating $1 RWA buys (nothing is signed or
   * sent). It must hold > $1 USDC and a little SOL, or Jupiter answers "Insufficient funds" and the
   * test can't run. Not a secret. Default: a large, long-lived USDC holder on mainnet.
   */
  BUY_CHECK_TAKER: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
      .default("7VHUFJHWu2CuExkJcJrzhQPJ2oygupTWkL2A2For4BmE"),
  ),
  NEXT_PUBLIC_APP_URL: z.preprocess(emptyToUndefined, z.string().url().default("http://localhost:3000")),
});

/**
 * Vercel's Upstash integration names its variables KV_REST_API_URL / KV_REST_API_TOKEN; accept those
 * too. On Vercel, the app URL defaults to the project's production domain.
 */
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : undefined;
export const env = schema.parse({
  ...process.env,
  UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
  UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || vercelUrl,
});

/** Booleans only — safe to return from /api/health. */
export function integrationStatus() {
  return {
    coingecko: Boolean(env.COINGECKO_API_KEY),
    jupiterKey: Boolean(env.JUPITER_API_KEY),
    anthropic: Boolean(env.ANTHROPIC_API_KEY),
    redis: Boolean(env.REDIS_URL || (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN)),
    customRpc: env.SOLANA_RPC_URL !== "https://api.mainnet-beta.solana.com",
  };
}
