// Run: pnpm dev --port 3100, then: node e2e/manual/buy-flow.mjs <screenshot-dir>
// Full buy-flow UI test with a fake Wallet Standard wallet. No real keys, no real swap:
// /api/swap/order?taker=… and /api/swap/execute are mocked; plain quotes hit Jupiter for real.
import { chromium } from "@playwright/test";
import { Keypair, PublicKey, TransactionMessage, VersionedTransaction } from "@solana/web3.js";

const out = process.argv[2];
const base = "http://localhost:3100";
const pk = new PublicKey(new Uint8Array(32).fill(7));
const address = pk.toBase58();
const msg = new TransactionMessage({
  payerKey: pk,
  recentBlockhash: Keypair.generate().publicKey.toBase58(),
  instructions: [],
}).compileToV0Message();
const txB64 = Buffer.from(new VersionedTransaction(msg).serialize()).toString("base64");
const log = [];

const initWallet = ({ address, bytes }) => {
  const account = {
    address,
    publicKey: new Uint8Array(bytes),
    chains: ["solana:mainnet"],
    features: ["solana:signTransaction"],
  };
  const listeners = new Set();
  const wallet = {
    version: "1.0.0",
    name: "Test Wallet",
    icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxIDEiPjxyZWN0IHdpZHRoPSIxIiBoZWlnaHQ9IjEiIGZpbGw9IiM5OTQ1RkYiLz48L3N2Zz4=",
    chains: ["solana:mainnet"],
    accounts: [],
    features: {
      "standard:connect": {
        version: "1.0.0",
        connect: async () => {
          wallet.accounts = [account];
          listeners.forEach((l) => l({ accounts: wallet.accounts }));
          return { accounts: wallet.accounts };
        },
      },
      "standard:disconnect": {
        version: "1.0.0",
        disconnect: async () => {
          wallet.accounts = [];
          listeners.forEach((l) => l({ accounts: [] }));
        },
      },
      "standard:events": {
        version: "1.0.0",
        on: (_e, l) => {
          listeners.add(l);
          return () => listeners.delete(l);
        },
      },
      "solana:signTransaction": {
        version: "1.0.0",
        supportedTransactionVersions: ["legacy", 0],
        signTransaction: async (...inputs) => {
          window.__signed = (window.__signed ?? 0) + 1;
          return inputs.map((i) => ({ signedTransaction: i.transaction }));
        },
      },
    },
  };
  const cb = ({ register }) => register(wallet);
  try {
    window.dispatchEvent(new CustomEvent("wallet-standard:register-wallet", { detail: cb }));
  } catch {}
  try {
    (window.navigator.wallets ||= []).push(cb);
  } catch {}
  window.addEventListener("wallet-standard:app-ready", (e) => e.detail.register(wallet));
};

const browser = await chromium.launch();
async function run(name, { lamports, red = false, executeOk = true }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => log.push(`${name} PAGEERROR: ${e.message}`));
  await page.addInitScript(initWallet, { address, bytes: Array.from(pk.toBytes()) });
  await page.route("**/api/wallet/*/balances", (r) => r.fulfill({ json: { lamports, usdcUnits: 0 } }));
  await page.route("**/api/swap/order?*", async (r) => {
    if (!r.request().url().includes("taker=")) return r.fallback();
    const u = new URL(r.request().url());
    await r.fulfill({
      json: {
        requestId: "test-request-0001",
        transaction: txB64,
        inAmount: u.searchParams.get("amount"),
        outAmount: "123456789000",
        inUsdValue: 1,
        outUsdValue: 0.99,
        priceImpactPct: -0.2,
        slippageBps: 100,
        feeBps: 10,
        router: "metis",
        gasless: false,
        lastValidBlockHeight: "1",
        problem: null,
      },
    });
  });
  await page.route("**/api/swap/execute", (r) =>
    r.fulfill({
      json: executeOk
        ? {
            ok: true,
            signature: "5VERYfakeSignature1111111111111111111111111111111111111111111111111111",
            code: 0,
            message: null,
            totalInputAmount: "1",
            totalOutputAmount: "123456789000",
          }
        : {
            ok: false,
            signature: null,
            code: -1005,
            message: "The price moved before your swap landed. Nothing was spent. Tap Buy again.",
            totalInputAmount: null,
            totalOutputAmount: null,
          },
    }),
  );
  if (red) {
    await page.addInitScript(() =>
      localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ showRisky: true })),
    );
    // Make the first card red via the feed mock: fetch real feed and recolor.
    await page.route("**/api/feed?*", async (r) => {
      const res = await r.fetch();
      const body = await res.json();
      if (body.cards?.[0]) body.cards[0].safety.level = "red";
      await r.fulfill({ json: body });
    });
  }
  await page.goto(base + "/swipe");
  await page.getByRole("button", { name: "Connect" }).click();
  await page.getByRole("button", { name: /Test Wallet/ }).click();
  await page.getByRole("button", { name: /^Wallet / }).waitFor({ timeout: 15000 });
  log.push(`${name}: connected`);
  await page.screenshot({ path: `${out}/buy-${name}-0-connected.png` });
  await page.keyboard.press("ArrowRight");
  await page.getByRole("dialog").waitFor();
  await page
    .getByText(/≈ [\d.]+ SOL/)
    .waitFor({ timeout: 15000 })
    .catch(() => log.push(`${name}: SOL price never loaded`));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/buy-${name}-1-sheet.png` });
  const buyBtn = page.getByRole("button", { name: /^Buy / });
  log.push(`${name}: buy enabled=${await buyBtn.isEnabled()}`);
  if (red) {
    await page.getByRole("checkbox").check();
    log.push(`${name}: after ack enabled=${await buyBtn.isEnabled()}`);
  }
  if (await buyBtn.isEnabled()) {
    await buyBtn.click();
    await page
      .getByText(/You sniped|price moved/)
      .waitFor({ timeout: 15000 })
      .catch(() => log.push(`${name}: no result`));
    await page.waitForTimeout(600);
    log.push(`${name}: signed=${await page.evaluate(() => window.__signed ?? 0)}`);
    await page.screenshot({ path: `${out}/buy-${name}-2-result.png` });
    if (executeOk) {
      await page.goto(base + "/wallet");
      await page.getByText("My Snipes").first().waitFor();
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${out}/buy-${name}-3-snipes.png` });
    }
  }
  await ctx.close();
}

await run("ok", { lamports: 500_000_000 });
await run("poor", { lamports: 5_000_000 });
await run("red", { lamports: 500_000_000, red: true });
await run("fail", { lamports: 500_000_000, executeOk: false });
console.log(log.join("\n"));
await browser.close();
