import "server-only";
import { verify } from "node:crypto";
import { PublicKey } from "@solana/web3.js";

// DER prefix of an Ed25519 SubjectPublicKeyInfo; the 32-byte key follows.
const SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");

/** True if `signature` (64 bytes) is `wallet`'s Ed25519 signature of `message` (UTF-8). */
export function verifyWalletSignature(wallet: string, message: string, signature: Uint8Array): boolean {
  try {
    if (signature.length !== 64) return false;
    const key = Buffer.concat([SPKI_PREFIX, new PublicKey(wallet).toBuffer()]);
    return verify(null, Buffer.from(message, "utf8"), { key, format: "der", type: "spki" }, signature);
  } catch {
    return false;
  }
}
