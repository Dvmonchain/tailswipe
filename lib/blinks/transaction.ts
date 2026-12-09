import "server-only";
import {
  AddressLookupTableAccount,
  ComputeBudgetProgram,
  PublicKey,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import { jupBuild } from "@/lib/jupiter/client";
import { bytesToBase64 } from "@/lib/solana/base64";
import { simulateTransaction } from "@/lib/solana/rpc";
import { SOL_MINT } from "@/lib/swap/constants";
import type { JupBuild, JupInstruction } from "@/lib/swap/types";

/** Long-tail tokens move fast; Metis /build has no auto slippage we rely on (D31). */
export const BLINK_SLIPPAGE_BPS = 300;
const MAX_CU = 1_400_000;

export class BlinkBuildError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlinkBuildError";
  }
}

const toIx = (i: JupInstruction) =>
  new TransactionInstruction({
    programId: new PublicKey(i.programId),
    keys: i.accounts.map((a) => ({
      pubkey: new PublicKey(a.pubkey),
      isSigner: a.isSigner,
      isWritable: a.isWritable,
    })),
    data: Buffer.from(i.data, "base64"),
  });

/** Lookup tables straight from Jupiter's response (no extra RPC round-trip). */
const lookupTables = (b: JupBuild) =>
  Object.entries(b.addressesByLookupTableAddress ?? {}).map(
    ([key, addresses]) =>
      new AddressLookupTableAccount({
        key: new PublicKey(key),
        state: {
          deactivationSlot: BigInt("18446744073709551615"),
          lastExtendedSlot: 0,
          lastExtendedSlotStartIndex: 0,
          addresses: addresses.map((a) => new PublicKey(a)),
        },
      }),
  );

function assemble(b: JupBuild, payer: PublicKey, cuLimit: number) {
  const ixs = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: cuLimit }),
    // Jupiter's compute-budget list sets the priority fee; drop any limit it sends (we size our own).
    ...b.computeBudgetInstructions.filter((i) => Buffer.from(i.data, "base64")[0] !== 2).map(toIx),
    ...b.otherInstructions.map(toIx),
    ...b.setupInstructions.map(toIx),
    toIx(b.swapInstruction),
    ...(b.cleanupInstruction ? [toIx(b.cleanupInstruction)] : []),
    ...(b.tipInstruction ? [toIx(b.tipInstruction)] : []),
  ];
  // A 32-byte blockhash base58-encodes exactly like a public key.
  const recentBlockhash = new PublicKey(Uint8Array.from(b.blockhashWithMetadata.blockhash)).toBase58();
  const message = new TransactionMessage({
    payerKey: payer,
    recentBlockhash,
    instructions: ixs,
  }).compileToV0Message(lookupTables(b));
  return new VersionedTransaction(message);
}

/**
 * An unsigned SOL → token swap for `account`, sized by simulation. The wallet
 * signs and sends it. Throws BlinkBuildError with a user-facing message.
 */
export async function buildBlinkSwap(args: { account: string; outputMint: string; lamports: string }) {
  const build = await jupBuild({
    inputMint: SOL_MINT,
    outputMint: args.outputMint,
    amount: args.lamports,
    taker: args.account,
    slippageBps: BLINK_SLIPPAGE_BPS,
  });
  const payer = new PublicKey(args.account);

  const sim = await simulateTransaction(bytesToBase64(assemble(build, payer, MAX_CU).serialize()));
  if (!sim.ok) {
    throw new BlinkBuildError(
      "This swap would fail right now (price moved or no route). Nothing was sent; try again.",
    );
  }
  const units = Math.min(MAX_CU, Math.ceil((sim.unitsConsumed ?? 300_000) * 1.2) + 10_000);
  const tx = assemble(build, payer, units);
  return {
    transaction: bytesToBase64(tx.serialize()),
    inAmount: build.inAmount,
    outAmount: build.outAmount,
    lastValidBlockHeight: build.blockhashWithMetadata.lastValidBlockHeight,
  };
}
