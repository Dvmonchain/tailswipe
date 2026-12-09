import "server-only";
import { z } from "zod";
import { getCache } from "@/lib/cache";
import { env } from "@/lib/env";
import { USDC_MINT } from "@/lib/swap/constants";

/**
 * Minimal Solana JSON-RPC over fetch, using the server's SOLANA_RPC_URL
 * (which may contain a private key in its URL, so it never reaches the browser).
 */
export class RpcError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RpcError";
  }
}

async function rpc<T>(method: string, params: unknown[], schema: z.ZodType<T>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(env.SOLANA_RPC_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
  } catch {
    throw new RpcError(`${method}: no response`);
  }
  if (!res.ok) throw new RpcError(`${method}: HTTP ${res.status}`);
  const body = (await res.json()) as { result?: unknown; error?: { message?: string } };
  if (body.error) throw new RpcError(`${method}: ${body.error.message ?? "error"}`);
  const parsed = schema.safeParse(body.result);
  if (!parsed.success) throw new RpcError(`${method}: unexpected shape`);
  return parsed.data;
}

const BalanceSchema = z.object({ value: z.number() });
const TokenAccountsSchema = z.object({
  value: z.array(
    z.object({
      account: z.object({
        data: z.object({
          parsed: z.object({
            info: z.object({ tokenAmount: z.object({ amount: z.string() }) }),
          }),
        }),
      }),
    }),
  ),
});

export interface WalletBalances {
  lamports: number;
  usdcUnits: number;
}

/** SOL + USDC balances for a wallet, cached 10s to spare the public RPC. */
export async function getWalletBalances(address: string): Promise<WalletBalances> {
  const cache = getCache();
  const key = `rpc:balances:${address}`;
  const hit = await cache.get<WalletBalances>(key);
  if (hit) return hit;
  const [bal, usdc] = await Promise.all([
    rpc("getBalance", [address, { commitment: "confirmed" }], BalanceSchema),
    rpc(
      "getTokenAccountsByOwner",
      [address, { mint: USDC_MINT }, { encoding: "jsonParsed", commitment: "confirmed" }],
      TokenAccountsSchema,
    ),
  ]);
  const out: WalletBalances = {
    lamports: bal.value,
    usdcUnits: usdc.value.reduce((s, a) => s + Number(a.account.data.parsed.info.tokenAmount.amount), 0),
  };
  await cache.set(key, out, 10);
  return out;
}

/** Drop the cached balances after a swap so the next read is fresh. */
export async function invalidateBalances(address: string) {
  await getCache().set(`rpc:balances:${address}`, null, 1);
}

const SimulationSchema = z.object({
  value: z.object({
    err: z.unknown().nullable(),
    unitsConsumed: z.number().nullable().optional(),
    logs: z.array(z.string()).nullable().optional(),
  }),
});

/**
 * Simulates an unsigned transaction (no signature check, fresh blockhash).
 * Used to size the compute-unit limit and to catch failures before the wallet
 * prompts.
 */
const MintInfoSchema = z.object({ value: z.unknown().nullable() });

/** A mint account, jsonParsed (Token-2022 extensions included). null = no such account. */
export async function getMintAccount(mint: string): Promise<unknown> {
  const r = await rpc(
    "getAccountInfo",
    [mint, { encoding: "jsonParsed", commitment: "confirmed" }],
    MintInfoSchema,
  );
  return r.value ?? null;
}

export async function simulateTransaction(base64Tx: string) {
  const r = await rpc(
    "simulateTransaction",
    [
      base64Tx,
      { encoding: "base64", sigVerify: false, replaceRecentBlockhash: true, commitment: "processed" },
    ],
    SimulationSchema,
  );
  return {
    ok: r.value.err == null,
    err: r.value.err ?? null,
    unitsConsumed: r.value.unitsConsumed ?? null,
    logs: r.value.logs ?? [],
  };
}
