import { z } from "zod";

/**
 * Jupiter Swap API V2 response schemas (https://api.jup.ag/swap/v2).
 * Lenient on purpose: Jupiter adds fields often; we only rely on these.
 * Sample: docs/samples/jupiter_order_quote.json.
 */
const optNum = z.number().nullable().optional();
const optStr = z.string().nullable().optional();

export const JupOrderSchema = z
  .object({
    requestId: z.string(),
    inputMint: z.string(),
    outputMint: z.string(),
    inAmount: z.string(),
    outAmount: z.string(),
    transaction: z.string().nullable().optional(),
    router: optStr,
    mode: optStr,
    slippageBps: optNum,
    feeBps: optNum,
    inUsdValue: optNum,
    outUsdValue: optNum,
    /** Percentage points: -0.1 means -0.1%. */
    priceImpact: optNum,
    gasless: z.boolean().nullable().optional(),
    signatureFeeLamports: optNum,
    prioritizationFeeLamports: optNum,
    rentFeeLamports: optNum,
    lastValidBlockHeight: z.union([z.string(), z.number()]).nullable().optional(),
    expireAt: optStr,
    errorCode: optNum,
    errorMessage: optStr,
    error: optStr,
  })
  .passthrough();
export type JupOrder = z.infer<typeof JupOrderSchema>;

export const JupExecuteSchema = z
  .object({
    status: z.enum(["Success", "Failed"]),
    signature: optStr,
    slot: z.union([z.string(), z.number()]).nullable().optional(),
    code: z.number(),
    error: optStr,
    totalInputAmount: optStr,
    totalOutputAmount: optStr,
    inputAmountResult: optStr,
    outputAmountResult: optStr,
  })
  .passthrough();
export type JupExecute = z.infer<typeof JupExecuteSchema>;

/** What /api/swap/order returns to the browser. */
export interface SwapOrder {
  requestId: string;
  /** base64 unsigned transaction; null for quotes (no taker). */
  transaction: string | null;
  inAmount: string;
  outAmount: string;
  inUsdValue: number | null;
  outUsdValue: number | null;
  priceImpactPct: number | null;
  slippageBps: number | null;
  feeBps: number | null;
  router: string | null;
  gasless: boolean;
  lastValidBlockHeight: string | null;
  /**
   * Present when Jupiter could not build a transaction for this taker, or (simulate=1) when the
   * transaction failed a Solana simulation for this wallet. code -10 = issuer restricted.
   */
  problem: { code: number; message: string } | null;
  /** simulate=1: the transaction passed a Solana simulation with this wallet as the buyer. */
  simulated?: boolean;
}

/** What /api/swap/execute returns to the browser. */
export interface SwapResult {
  ok: boolean;
  signature: string | null;
  code: number;
  message: string | null;
  totalInputAmount: string | null;
  totalOutputAmount: string | null;
}

/** One instruction as Jupiter /build returns it. */
const JupInstructionSchema = z.object({
  programId: z.string(),
  accounts: z.array(z.object({ pubkey: z.string(), isSigner: z.boolean(), isWritable: z.boolean() })),
  data: z.string(), // base64
});
export type JupInstruction = z.infer<typeof JupInstructionSchema>;

/**
 * GET /swap/v2/build: raw Metis instructions for transactions we assemble and
 * the wallet sends itself (Blinks, D31). Sample: docs/samples/jupiter_build.json.
 */
export const JupBuildSchema = z
  .object({
    inAmount: z.string(),
    outAmount: z.string(),
    otherAmountThreshold: z.string().optional(),
    slippageBps: z.number().optional(),
    priceImpactPct: z.union([z.string(), z.number()]).optional(),
    computeBudgetInstructions: z.array(JupInstructionSchema).default([]),
    setupInstructions: z.array(JupInstructionSchema).default([]),
    swapInstruction: JupInstructionSchema,
    cleanupInstruction: JupInstructionSchema.nullable().optional(),
    otherInstructions: z.array(JupInstructionSchema).default([]),
    tipInstruction: JupInstructionSchema.nullable().optional(),
    addressesByLookupTableAddress: z.record(z.string(), z.array(z.string())).nullable().default({}),
    blockhashWithMetadata: z.object({
      blockhash: z.array(z.number().int().min(0).max(255)).length(32),
      lastValidBlockHeight: z.number(),
    }),
  })
  .passthrough();
export type JupBuild = z.infer<typeof JupBuildSchema>;
