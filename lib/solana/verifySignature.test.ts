import { generateKeyPairSync, sign } from "node:crypto";
import { PublicKey } from "@solana/web3.js";
import { describe, expect, it } from "vitest";
import { verifyWalletSignature } from "./verifySignature";

function wallet() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const raw = Buffer.from(publicKey.export({ format: "jwk" }).x!, "base64url");
  return {
    address: new PublicKey(raw).toBase58(),
    sign: (m: string) => sign(null, Buffer.from(m), privateKey),
  };
}

describe("wallet signature check", () => {
  it("accepts the wallet's own signature of the exact message", () => {
    const w = wallet();
    expect(verifyWalletSignature(w.address, "hello", w.sign("hello"))).toBe(true);
  });
  it("rejects another message, another wallet and junk", () => {
    const w = wallet();
    const other = wallet();
    expect(verifyWalletSignature(w.address, "hello!", w.sign("hello"))).toBe(false);
    expect(verifyWalletSignature(other.address, "hello", w.sign("hello"))).toBe(false);
    expect(verifyWalletSignature(w.address, "hello", new Uint8Array(64))).toBe(false);
    expect(verifyWalletSignature("not-a-wallet", "hello", w.sign("hello"))).toBe(false);
  });
});
