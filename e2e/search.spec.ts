import { expect, test, type Page } from "@playwright/test";
import type { SearchItem, SearchResponse } from "../lib/search/types";
import { mockApi } from "./helpers";

const item = (o: Partial<SearchItem>): SearchItem => ({
  mint: "m",
  href: "/asset/x",
  assetClass: "stock",
  symbol: "X",
  name: "X",
  fullName: null,
  issuerName: null,
  imageUrl: null,
  priceUsd: 1,
  change24hPct: 1.2,
  liquidityUsd: 1_000_000,
  score: { kind: "quality", score: 90, level: "green" },
  match: 90,
  ...o,
});

const SP500: SearchResponse = {
  query: "S&P 500",
  directHref: null,
  addressError: null,
  indexLoading: false,
  groups: [
    {
      assetClass: "etf",
      label: "ETFs",
      items: [
        item({
          mint: "SPYBo66VJPFjh1pXMb9Le53kDYWTK1zzYVDeVRWtsbi",
          href: "/asset/state-street-spdr-s-p-500-etf-trust-backpack-securities",
          assetClass: "etf",
          symbol: "SPY",
          name: "State Street SPDR S&P 500 ETF Trust",
          fullName: "State Street SPDR S&P 500 ETF Trust (Backpack Securities)",
          issuerName: "Backpack Securities",
          score: { kind: "quality", score: 88, level: "green" },
        }),
      ],
    },
    {
      assetClass: "meme",
      label: "Memes & Long Tail",
      items: [
        item({
          mint: "MemeMint11111111111111111111111111111111111",
          href: "/token/MemeMint11111111111111111111111111111111111?pool=p",
          assetClass: "meme",
          symbol: "S&P 500",
          name: "Standard & Poor's 500",
          score: { kind: "safety", score: 30, level: "red" },
          match: 40,
        }),
      ],
    },
  ],
};

async function mockSearch(page: Page, examples = ["Tesla", "gold", "S&P 500", "BONK", "paste an address"]) {
  await page.route("**/api/search/examples", (r) => r.fulfill({ json: { examples, indexLoading: false } }));
  await page.route("**/api/search?*", (r) => {
    const q = new URL(r.request().url()).searchParams.get("q") ?? "";
    if (q === "S&P 500") return r.fulfill({ json: SP500 });
    return r.fulfill({
      json: { query: q, directHref: null, addressError: null, indexLoading: false, groups: [] },
    });
  });
}

/** The search field: inline from 1024px, behind the search icon on phones. */
async function openSearch(page: Page) {
  const icon = page.getByRole("button", { name: "Search tokens" });
  if (await icon.isVisible()) await icon.click();
  const box = page.locator("input[role=combobox]:visible").first();
  await expect(box).toBeVisible();
  return box;
}

test.describe("search", () => {
  test("rotating placeholder cycles real examples", async ({ page }) => {
    await mockApi(page);
    await mockSearch(page);
    await page.goto("/swipe");
    await openSearch(page);
    const ph = page.getByTestId("search-placeholder").locator("visible=true").first();
    await expect(ph).toContainText("Search anything on Solana — try");
    const example = ph.getByTestId("placeholder-example");
    await expect(example).toHaveText("Tesla");
    await expect(example).toHaveText("gold", { timeout: 4_000 });
  });

  test("reduced motion shows the static placeholder", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockApi(page);
    await mockSearch(page);
    await page.goto("/swipe");
    await openSearch(page);
    await expect(
      page
        .getByTestId("search-placeholder")
        .locator("visible=true")
        .first()
        .getByText("Search memes, stocks, ETFs, gold — anything on Solana", { exact: true }),
    ).toBeVisible();
  });

  test("results are grouped by class with chips and score badges; full name in the tooltip", async ({
    page,
  }) => {
    await mockApi(page);
    await mockSearch(page);
    await page.goto("/swipe");
    const box = await openSearch(page);
    await box.fill("S&P 500");
    const list = page.getByRole("listbox", { name: "Search results" });
    await expect(list.getByRole("button", { name: /^All/ })).toBeVisible();
    await expect(list.getByRole("button", { name: /^ETFs/ })).toBeVisible();
    await expect(list.getByRole("button", { name: /^Memes & Long Tail/ })).toBeVisible();
    await expect(list.getByRole("region", { name: "ETFs" })).toBeVisible();
    const spy = list.getByText("State Street SPDR S&P 500 ETF Trust", { exact: true });
    await expect(spy).toHaveAttribute("title", "State Street SPDR S&P 500 ETF Trust (Backpack Securities)");
    await expect(list.getByLabel("Quality: Strong, score 88 out of 100")).toBeVisible();
    await expect(list.getByLabel("Safety: High risk, score 30 out of 100")).toBeVisible();
    // A chip filters to one class.
    await list.getByRole("button", { name: /^ETFs/ }).click();
    await expect(list.getByRole("region", { name: "Memes & Long Tail" })).toHaveCount(0);
    await expect(spy).toBeVisible();
  });

  test("empty and address states", async ({ page }) => {
    await mockApi(page);
    await mockSearch(page);
    await page.goto("/swipe");
    const box = await openSearch(page);
    await box.fill("zzqqxx");
    await expect(
      page.getByText("Not on Solana (yet). Tailswipe covers memes, long-tail tokens"),
    ).toBeVisible();
    await box.fill("0xdAC17F958D2ee523a2206206994597C13D831ec7");
    await expect(page.getByText("That's an Ethereum-style address. Tailswipe is Solana-only.")).toBeVisible();
    await box.fill("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB26O0l");
    await expect(page.getByText("That doesn't look like a Solana address.")).toBeVisible();
  });
});

test.describe("tokenized assets always open their asset page", () => {
  const RWAS = {
    TSLAx: ["XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB", "tesla-xstock"],
    SPY: [
      "SPYBo66VJPFjh1pXMb9Le53kDYWTK1zzYVDeVRWtsbi",
      "state-street-spdr-s-p-500-etf-trust-backpack-securities",
    ],
    USO: ["USNv3NkKA27Dh4nsHJDPhW4VoEcTQmjoZyJt2dqdwFu", "united-states-oil-fund-lp-backpack-securities"],
    XAUT0: ["AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P", "tether-gold-tokens"],
  } as const;
  for (const [sym, [mint, id]] of Object.entries(RWAS)) {
    test(`${sym} by address (shared link, pasted mint, watchlist)`, async ({ page }) => {
      await mockApi(page);
      await page.goto(`/token/${mint}?pool=AnyPoolFromAnOldLink1111111111111111111111`);
      await expect(page).toHaveURL(new RegExp(`/asset/${id}$`));
    });
  }

  test("BONK stays a meme page", async ({ page }) => {
    await mockApi(page);
    await page.goto("/token/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263");
    await expect(page).toHaveURL(/\/token\/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263$/);
  });
});
