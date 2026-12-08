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
  /** "pro" (paid plans: Basic/Analyst/Lite/Pro) or "demo" (free key). Pro-only sections degrade on demo. */
  COINGECKO_API_PLAN: z.preprocess(
    (v) => (typeof v === "string" ? v.trim().toLowerCase() || undefined : v),
    z.enum(["pro", "demo"]).default("pro"),
  ),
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
  NEXT_PUBLIC_APP_URL: z.preprocess(emptyToUndefined, z.string().url().default("http://localhost:3000")),
});

export const env = schema.parse(process.env);

/** Booleans only — safe to return from /api/health. */
export function integrationStatus() {
  return {
    coingecko: Boolean(env.COINGECKO_API_KEY),
    coingeckoPlan: env.COINGECKO_API_PLAN,
    jupiterKey: Boolean(env.JUPITER_API_KEY),
    anthropic: Boolean(env.ANTHROPIC_API_KEY),
    redis: Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN),
    customRpc: env.SOLANA_RPC_URL !== "https://api.mainnet-beta.solana.com",
  };
}
