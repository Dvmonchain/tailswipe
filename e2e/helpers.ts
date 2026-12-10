import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { Keypair, PublicKey, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import chart from "./fixtures/chart.json" with { type: "json" };
import feed from "./fixtures/feed.json" with { type: "json" };
import feedRwa from "./fixtures/feed-rwa.json" with { type: "json" };
import feedRwaViewOnly from "./fixtures/feed-rwa-viewonly.json" with { type: "json" };
import assetChart from "./fixtures/asset-chart.json" with { type: "json" };
import assetDetail from "./fixtures/asset-detail.json" with { type: "json" };
import assetVenues from "./fixtures/asset-venues.json" with { type: "json" };
import assetsStocksGreen from "./fixtures/assets-stocks-green.json" with { type: "json" };
import compare from "./fixtures/compare.json" with { type: "json" };
import heatmapMemes from "./fixtures/heatmap-memes.json" with { type: "json" };
import heatmapTokenized from "./fixtures/heatmap-tokenized.json" with { type: "json" };
import marketOverview from "./fixtures/market-overview.json" with { type: "json" };
import rates from "./fixtures/rates.json" with { type: "json" };
import token from "./fixtures/token.json" with { type: "json" };
import walletReport from "./fixtures/wallet-report.json" with { type: "json" };

export const FEED = feed;
export const FEED_RWA = feedRwa;
export const FEED_RWA_VIEW_ONLY = feedRwaViewOnly;
export const ASSETS = assetsStocksGreen;
export const ASSET_DETAIL = assetDetail;
export const COMPARE = compare;
export const HEATMAP = heatmapTokenized;
export const TOKEN = token;

type Card = (typeof feed.cards)[number];

export interface MockOptions {
  cards?: Card[];
  showRisky?: boolean;
  lamports?: number;
  usdcUnits?: number;
  executeOk?: boolean;
  settings?: Record<string, unknown>;
  /** Jupiter price impact for quotes (percentage points, e.g. -4.2). */
  priceImpactPct?: number;
  /** /api/swap/max answer: largest buy (USD) under 3% price impact. */
  swapMaxUsd?: number | null;
  /** RWA tabs: pretend nothing in the tab is buyable (empty-tab explainer). */
  noBuyable?: boolean;
  /** RWA tabs: also return cards whose buy check failed after the feed was built. */
  staleBlocked?: boolean;
}

/** Mocks every app API route with fixtures. Nothing leaves the browser. */
export async function mockApi(page: Page, o: MockOptions = {}) {
  const settings = { onboarded: true, currency: "USD", currencyChosen: true, ...o.settings };
  await page.addInitScript((s) => localStorage.setItem("tailswipe:settings:v1", JSON.stringify(s)), settings);

  const cards = o.cards ?? feed.cards;
  await page.route("**/api/feed?*", (r) => {
    // Tokenized-asset tabs get the recorded RWA feed; "all" and memes get the meme feed.
    const u = new URL(r.request().url());
    const cls = u.searchParams.get("assetClass") ?? "meme";
    if (cls !== "meme" && cls !== "all") {
      // `staleBlocked`: cards whose buy check failed after the feed was built (the card must still be safe).
      const extra = o.staleBlocked ? [feedRwaViewOnly.restricted, feedRwaViewOnly.noMarket] : [];
      const buyable = o.noBuyable ? [] : feedRwa.cards;
      return r.fulfill({
        json: {
          ...feedRwa,
          cards: [...buyable, ...extra],
          buyableTotal: buyable.length,
          nextCursor: null,
        },
      });
    }
    return r.fulfill({ json: { ...feed, cards, nextCursor: null } });
  });
  await page.route("**/api/rates", (r) => r.fulfill({ json: rates }));
  // Analyst: screener, market strip and the tokenized-asset page.
  await page.route("**/api/assets?*", (r) =>
    r.fulfill({ json: { ...assetsStocksGreen, generatedAt: new Date().toISOString() } }),
  );
  await page.route("**/api/market/overview", (r) => r.fulfill({ json: marketOverview }));
  await page.route("**/api/market/heatmap?*", (r) =>
    r.fulfill({
      json:
        new URL(r.request().url()).searchParams.get("group") === "memes" ? heatmapMemes : heatmapTokenized,
    }),
  );
  await page.route("**/api/compare?*", (r) => {
    const tf = new URL(r.request().url()).searchParams.get("tf") ?? "7d";
    return r.fulfill({ json: { ...compare, tf } });
  });
  await page.route("**/api/export.csv?*", (r) =>
    r.fulfill({
      body: "# Data by CoinGecko API — exported 2026-12-11 09:00:00 UTC\r\nAsset,Symbol\r\nTesla xStock,TSLAX\r\n",
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="tailswipe-stock.csv"',
      },
    }),
  );
  await page.route(/\/api\/asset\/[^/?]+(\?.*)?$/, (r) => r.fulfill({ json: assetDetail }));
  await page.route("**/api/asset/*/chart?*", (r) => r.fulfill({ json: assetChart }));
  await page.route("**/api/asset/*/venues?*", (r) => r.fulfill({ json: assetVenues }));
  await page.route("**/api/token/*/chart?*", (r) => r.fulfill({ json: chart }));
  await page.route(/\/api\/token\/[^/]+(\?.*)?$/, (r) => r.fulfill({ json: token }));
  await page.route("**/api/token/*/holders", (r) => r.fulfill({ json: { holders: [] } }));
  await page.route("**/api/summary", (r) => r.fulfill({ json: { summaries: {}, enabled: false } }));
  await page.route("**/api/events", (r) => r.fulfill({ status: 204 }));
  await page.route("**/api/wallet/*/report", (r) => r.fulfill({ json: walletReport }));
  await page.route("**/api/wallet/*/balances", (r) =>
    r.fulfill({ json: { lamports: o.lamports ?? 500_000_000, usdcUnits: o.usdcUnits ?? 0 } }),
  );
  await page.route("**/api/prices?*", (r) => {
    const mints = new URL(r.request().url()).searchParams.get("mints")!.split(",");
    const prices = Object.fromEntries(
      mints.map((m) => {
        const c = cards.find((x) => x.mint === m);
        return [
          m,
          {
            priceUsd: c?.priceUsd ?? 0.001,
            decimals: c?.decimals ?? 6,
            name: c?.name ?? null,
            symbol: c?.symbol ?? null,
            imageUrl: null,
          },
        ];
      }),
    );
    return r.fulfill({ json: { prices, updatedAt: new Date().toISOString() } });
  });
  await page.route("**/api/swap/max?*", (r) =>
    r.fulfill({ json: { maxUsd: o.swapMaxUsd ?? null, maxImpactPct: 3 } }),
  );
  await page.route("**/api/swap/order?*", (r) => {
    const u = new URL(r.request().url());
    const taker = u.searchParams.get("taker");
    return r.fulfill({
      json: {
        requestId: "e2e-request-0001",
        transaction: taker ? unsignedTx(taker) : null,
        inAmount: u.searchParams.get("amount"),
        outAmount: "123456789",
        inUsdValue: 1,
        outUsdValue: 0.99,
        priceImpactPct: o.priceImpactPct ?? -0.2,
        slippageBps: 100,
        feeBps: 10,
        router: "metis",
        gasless: false,
        lastValidBlockHeight: taker ? "1" : null,
        problem: null,
        ...(u.searchParams.get("simulate") === "1" ? { simulated: true } : {}),
      },
    });
  });
  await page.route("**/api/swap/execute", (r) =>
    r.fulfill({
      json:
        o.executeOk === false
          ? {
              ok: false,
              signature: null,
              code: -1005,
              message: "The price moved before your swap landed. Nothing was spent. Tap Buy again.",
              totalInputAmount: null,
              totalOutputAmount: null,
            }
          : {
              ok: true,
              signature: "5E2EfakeSignature11111111111111111111111111111111111111111111111111",
              code: 0,
              message: null,
              totalInputAmount: "1",
              totalOutputAmount: "123456789",
            },
    }),
  );
}

function unsignedTx(taker: string) {
  const msg = new TransactionMessage({
    payerKey: new PublicKey(taker),
    recentBlockhash: Keypair.generate().publicKey.toBase58(),
    instructions: [],
  }).compileToV0Message();
  return Buffer.from(new VersionedTransaction(msg).serialize()).toString("base64");
}

export const TEST_WALLET = new PublicKey(new Uint8Array(32).fill(7));

/** Registers a fake Wallet Standard wallet ("Test Wallet") that "signs" without keys. */
export async function installTestWallet(page: Page) {
  await page.addInitScript(
    ({ address, bytes }) => {
      const account = {
        address,
        publicKey: new Uint8Array(bytes),
        chains: ["solana:mainnet"],
        features: ["solana:signTransaction"],
      };
      const listeners = new Set<(p: unknown) => void>();
      const w = window as unknown as { __signed?: number; navigator: Navigator & { wallets?: unknown[] } };
      const wallet = {
        version: "1.0.0",
        name: "Test Wallet",
        icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxIDEiPjxyZWN0IHdpZHRoPSIxIiBoZWlnaHQ9IjEiIGZpbGw9IiM5OTQ1RkYiLz48L3N2Zz4=",
        chains: ["solana:mainnet"],
        accounts: [] as unknown[],
        features: {
          "standard:connect": {
            version: "1.0.0",
            connect: async () => {
              wallet.accounts = [account];
              listeners.forEach((l) => l({ accounts: wallet.accounts }));
              return { accounts: wallet.accounts };
            },
          },
          "standard:disconnect": { version: "1.0.0", disconnect: async () => void (wallet.accounts = []) },
          "standard:events": {
            version: "1.0.0",
            on: (_e: string, l: (p: unknown) => void) => {
              listeners.add(l);
              return () => listeners.delete(l);
            },
          },
          "solana:signTransaction": {
            version: "1.0.0",
            supportedTransactionVersions: ["legacy", 0],
            signTransaction: async (...inputs: { transaction: Uint8Array }[]) => {
              w.__signed = (w.__signed ?? 0) + 1;
              return inputs.map((i) => ({ signedTransaction: i.transaction }));
            },
          },
        },
      };
      const cb = ({ register }: { register: (x: unknown) => void }) => register(wallet);
      window.dispatchEvent(new CustomEvent("wallet-standard:register-wallet", { detail: cb }));
      window.addEventListener("wallet-standard:app-ready", (e) => (e as CustomEvent).detail.register(wallet));
    },
    { address: TEST_WALLET.toBase58(), bytes: Array.from(TEST_WALLET.toBytes()) },
  );
}

export async function connectTestWallet(page: Page) {
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByRole("button", { name: /Test Wallet/ }).click();
  await expect(page.getByRole("button", { name: /^Wallet / })).toBeVisible();
}

/** Fails on serious/critical WCAG 2 A/AA violations. */
export async function expectAccessible(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    bad.map(
      (v) =>
        `${v.id}: ${v.help} → ${v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(" "))
          .join(" | ")}`,
    ),
  ).toEqual([]);
}
