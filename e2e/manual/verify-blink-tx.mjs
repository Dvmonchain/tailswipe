// node e2e/manual/verify-blink-tx.mjs <post.json> <account>  — decode + simulate a Blink transaction (never signs or sends)
import { readFileSync } from "node:fs";
import { Connection, VersionedTransaction } from "@solana/web3.js";
const [file, account] = process.argv.slice(2);
const { transaction } = JSON.parse(readFileSync(file, "utf8"));
const tx = VersionedTransaction.deserialize(Buffer.from(transaction, "base64"));
const keys = tx.message.staticAccountKeys.map((k) => k.toBase58());
console.log("version:", tx.version, "| fee payer:", keys[0], "| payer is account:", keys[0] === account);
console.log(
  "required signers:",
  tx.message.header.numRequiredSignatures,
  "| signatures present:",
  tx.signatures.filter((s) => s.some((b) => b !== 0)).length,
);
const conn = new Connection(process.env.RPC ?? "https://api.mainnet-beta.solana.com", "confirmed");
const sim = await conn.simulateTransaction(tx, { sigVerify: false, replaceRecentBlockhash: true });
console.log("simulation error:", JSON.stringify(sim.value.err), "| compute units:", sim.value.unitsConsumed);
const out = (sim.value.logs ?? []).filter((l) => /Jupiter|JUP|success|failed|error/i.test(l)).slice(-4);
console.log(out.join("\n"));
