import { expect, test } from "@playwright/test";
import { displayName } from "../lib/rwa/displayName";
import {
  ASSET_DETAIL,
  COMPARE,
  HEATMAP,
  ASSETS,
  FEED,
  FEED_RWA,
  FEED_RWA_VIEW_ONLY,
  TOKEN,
  connectTestWallet,
  expectAccessible,
  installTestWallet,
  mockApi,
} from "./helpers";

const first = FEED.cards[0]!;
const second = FEED.cards[1]!;
// Behind-cards are aria-hidden, so role queries only see the top card.
const topCard = (page: import("@playwright/test").Page) =>
  page.locator("section[aria-label$='tokens']").getByRole("heading", { level: 2 });

test.describe("landing & info pages", () => {
  test("landing shows the pitch, CTA and attribution", async ({ page }) => {
    // The landing page is long and the axe scan covers all of it: under full-suite load it needs more than 45s.
    test.slow();
    await mockApi(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Swipe the long tail");
    await expect(page.getByRole("link", { name: /CoinGecko API/ }).first()).toBeVisible();
    await expectAccessible(page);
  });

  test("landing tells the stocks and Analyst story with live data", async ({ page }) => {
    // The landing page is long and the axe scan covers all of it: under full-suite load it needs more than 45s.
    test.slow();
    await mockApi(page);
    await page.goto("/");
    // Real-world assets chapter: live class tiles and the "one stock, many tokens" ranking.
    await page.getByRole("navigation").getByRole("link", { name: "Stocks & RWAs" }).first().click();
    await expect(page.getByRole("heading", { name: /Wall Street is on Solana now/ })).toBeInViewport();
    await expect(page.getByRole("list", { name: "Asset classes" }).locator(":scope > li")).toHaveCount(4);
    await expect(
      page.getByRole("list", { name: "Tesla tokens on Solana by Quality Score" }).getByRole("link").first(),
    ).toBeVisible();
    // Analyst chapter: a live mini screener.
    const analyst = page.locator("#analyst");
    await analyst.scrollIntoViewIfNeeded();
    await expect(analyst.getByRole("heading", { name: /Swipe on your phone/ })).toBeVisible();
    await expect(analyst.getByRole("table").getByRole("row").nth(1)).toBeVisible();
    await expect(analyst.getByRole("link", { name: "Open Analyst mode" })).toHaveAttribute(
      "href",
      "/analyst",
    );
    // Under the hood: every CoinGecko endpoint is listed.
    await expect(page.getByRole("heading", { name: /Every number is live/ })).toBeAttached();
    await expectAccessible(page);
  });

  test("landing class chips deep-link into the swipe deck", async ({ page }) => {
    await mockApi(page);
    await page.goto("/swipe?class=stock");
    await expect(page.getByRole("tab", { name: "Top movers" })).toBeVisible();
  });

  test("landing broadcast explains how it works and follows the scroll", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /How it works, live from the newsroom/ })).toBeVisible();
    const segments = page.getByRole("navigation", { name: "Broadcast segments" });
    await segments.getByRole("button", { name: /^Markets: jump to segment 5/ }).click();
    await expect(segments.getByRole("button", { name: /^Markets:/ })).toHaveAttribute("aria-current", "step");
    await expect(page.getByRole("heading", { name: "Swipe right to snipe $1" })).toBeInViewport();
  });

  test("Talia plays her recorded clips when they exist", async ({ page }) => {
    await page.addInitScript(() => {
      const played: string[] = [];
      (window as unknown as { __played: string[] }).__played = played;
      HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
        played.push(new URL(this.src).pathname);
        this.dispatchEvent(new Event("playing"));
        return Promise.resolve();
      };
      HTMLMediaElement.prototype.pause = function () {};
    });
    await page.route("**/voice/talia-*.m4a", (route) =>
      route.fulfill({ status: 200, contentType: "audio/mp4", body: "" }),
    );
    await mockApi(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Tap to hear Talia read the broadcast" }).click();
    const played = () => page.evaluate(() => (window as unknown as { __played: string[] }).__played);
    await expect.poll(played).toContain("/voice/talia-1.m4a");
    const segments = page.getByRole("navigation", { name: "Broadcast segments" });
    await segments.getByRole("button", { name: /^Markets: jump to segment 5/ }).click();
    await expect.poll(played).toContain("/voice/talia-5.m4a");
  });

  test("Talia reads the broadcast aloud after one tap, following the scroll", async ({ page }) => {
    // Without recorded clips, the browser's own speech is the backup.
    await page.route("**/voice/talia-*.m4a", (route) => route.fulfill({ status: 404, body: "" }));
    // A stand-in speech engine that records what would be said.
    await page.addInitScript(() => {
      const spoken: string[] = [];
      (window as unknown as { __spoken: string[] }).__spoken = spoken;
      class Utterance {
        text: string;
        voice: unknown = null;
        lang = "";
        rate = 1;
        pitch = 1;
        onstart: (() => void) | null = null;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(text: string) {
          this.text = text;
        }
      }
      Object.defineProperty(window, "SpeechSynthesisUtterance", { value: Utterance });
      Object.defineProperty(window, "speechSynthesis", {
        value: {
          speak: (u: Utterance) => {
            spoken.push(u.text);
            u.onstart?.();
          },
          cancel: () => {},
          getVoices: () => [],
          addEventListener: () => {},
          removeEventListener: () => {},
        },
      });
    });
    await mockApi(page);
    await page.goto("/");
    await page.getByRole("button", { name: "Tap to hear Talia read the broadcast" }).click();
    const spoken = () =>
      page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken.join(" "));
    await expect.poll(spoken).toContain("Good evening, swipers!");
    await expect(page.getByRole("button", { name: /^Sound on.*mute Talia/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const segments = page.getByRole("navigation", { name: "Broadcast segments" });
    await segments.getByRole("button", { name: /^Markets: jump to segment 5/ }).click();
    await expect.poll(spoken).toContain("Swipe right. One dollar.");
    // Only Talia's own lines are read, never the article text.
    expect(await spoken()).not.toContain("Every minute Tailswipe");

    await page.getByRole("button", { name: /^Sound on.*mute Talia/ }).click();
    await expect(page.getByRole("button", { name: "Tap to hear Talia read the broadcast" })).toBeVisible();
  });

  test("landing nav scrolls to How it works and the Watchlist explainer, every time", async ({ page }) => {
    await mockApi(page);
    await page.goto("/");
    const link = (name: string) =>
      page.getByRole("link", { name, exact: true }).locator("visible=true").first();
    for (let round = 0; round < 2; round++) {
      await link("Watchlist").click();
      await expect(page.getByRole("heading", { name: /Star it now/ })).toBeInViewport();
      await expect(page).toHaveURL(/\/#watchlist$/);
      await link("How it works").click();
      await expect(
        page.getByRole("heading", { name: /How it works, live from the newsroom/ }),
      ).toBeInViewport();
    }
    await expect(page.getByRole("link", { name: "Open your Watchlist" })).toHaveAttribute("href", "/saved");
  });

  test("how it works explains the score", async ({ page }) => {
    await mockApi(page);
    await page.route("**/api/stats", (r) =>
      r.fulfill({ json: { totals: {}, last7d: {}, storage: "memory", generatedAt: "" } }),
    );
    await page.goto("/how-it-works");
    await expect(page.getByRole("heading", { name: /Safety Score/ })).toBeVisible();
    await expect(page.getByText("30%").first()).toBeVisible();
    await expectAccessible(page);
  });
});

test.describe("swipe deck", () => {
  test("first visit shows the intro, then the deck", async ({ page }) => {
    await mockApi(page, { settings: { onboarded: false } });
    await page.goto("/swipe");
    await expect(page.getByRole("dialog", { name: "Swipe the long tail" })).toBeVisible();
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(topCard(page)).toHaveText(first.name);
  });

  test("keyboard: ← skips, ↑ opens details", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard shortcuts are a desktop feature");
    await mockApi(page);
    await page.goto("/swipe");
    await expect(topCard(page)).toHaveText(first.name);
    await page.keyboard.press("ArrowLeft");
    await expect(topCard(page)).toHaveText(second.name);
    await page.keyboard.press("ArrowUp");
    const details = page.getByRole("dialog", { name: "Token details" });
    await expect(details).toBeVisible();
    await expect(details.getByRole("region", { name: "Share this card" })).toBeVisible();
    await expect(details.getByRole("button", { name: "Copy Blink link" })).toBeVisible();
  });

  test("skip button advances the deck", async ({ page }) => {
    await mockApi(page);
    await page.goto("/swipe");
    await expect(topCard(page)).toHaveText(first.name);
    await page.getByRole("button", { name: /^Skip/ }).click();
    await expect(topCard(page)).toHaveText(second.name);
  });

  test("star saves to the watchlist, which can remove it", async ({ page }) => {
    await mockApi(page);
    await page.goto("/swipe");
    await expect(topCard(page)).toHaveText(first.name);
    await page.getByRole("button", { name: "Save to watchlist (S)" }).click();
    await expect(page.getByRole("button", { name: "Remove from watchlist (S)" })).toBeVisible();
    await page.goto("/saved");
    const list = page.getByRole("list", { name: "Saved tokens" });
    await expect(list.getByText(first.name)).toBeVisible();
    await expectAccessible(page);
    await page.getByRole("button", { name: `Remove ${first.symbol} from watchlist` }).click();
    await expect(page.getByText("Nothing saved yet")).toBeVisible();
  });

  test.describe("a first visit from anywhere shows naira", () => {
    test.use({ timezoneId: "America/New_York", locale: "en-US" });
    test("NGN is the default even for a US visitor", async ({ page }) => {
      await mockApi(page, { settings: { currencyChosen: false } });
      await page.goto("/swipe");
      await expect(page.locator("section[aria-label$='tokens']").getByText(/₦/).first()).toBeVisible();
    });
  });

  test("currency switch re-renders prices", async ({ page }) => {
    await mockApi(page);
    await page.goto("/swipe");
    // Under 380px the currency picker lives in Settings; wider screens have it in the top bar.
    const picker = page
      .getByRole("combobox", { name: /Display currency/ })
      .locator("visible=true")
      .first();
    if (!(await picker.isVisible())) await page.getByRole("button", { name: "Settings" }).click();
    await page
      .getByRole("combobox", { name: /Display currency/ })
      .locator("visible=true")
      .first()
      .click();
    await page.getByRole("option", { name: /Kenyan shilling/ }).click();
    await page.keyboard.press("Escape");
    await expect(page.locator("section[aria-label$='tokens']").getByText(/KES/).first()).toBeVisible();
  });

  test("Show the API labels the feed with its endpoint", async ({ page }) => {
    await mockApi(page, { settings: { showApi: true } });
    await page.goto("/swipe");
    await expect(page.getByText("/onchain/networks/solana/trending_pools")).toBeVisible();
  });

  test("swipe screen is accessible", async ({ page }) => {
    await mockApi(page);
    await page.goto("/swipe");
    await expect(topCard(page)).toHaveText(first.name);
    await expectAccessible(page);
  });
});

test.describe("buying (fake wallet, mocked Jupiter)", () => {
  test("buy → wallet signs → success → My Snipes", async ({ page }) => {
    await installTestWallet(page);
    await mockApi(page);
    await page.goto("/swipe");
    await connectTestWallet(page);
    await page
      .getByRole("button", { name: /^Snipe /, exact: false })
      .first()
      .click();
    const sheet = page.getByRole("dialog", { name: `Buy ${first.symbol}` });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText("Price impact")).toBeVisible();
    await sheet.getByRole("button", { name: new RegExp(`^Buy .* of ${first.symbol}`) }).click();
    await expect(sheet.getByText(`You sniped ${first.symbol}!`)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __signed?: number }).__signed)).toBe(1);
    await sheet.getByRole("link", { name: "My Snipes" }).click();
    await expect(page.getByRole("main").getByRole("link", { name: first.symbol })).toBeVisible();
  });

  test("not enough SOL blocks the buy and explains how to add SOL", async ({ page }) => {
    await installTestWallet(page);
    await mockApi(page, { lamports: 1_000_000 });
    await page.goto("/swipe");
    await connectTestWallet(page);
    await page
      .getByRole("button", { name: /^Snipe /, exact: false })
      .first()
      .click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByText("Add SOL to buy")).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Add SOL to continue" })).toBeDisabled();
  });

  test("amounts are typed in local currency, checked inline, and echoed exactly", async ({ page }) => {
    await installTestWallet(page);
    // 0.04 SOL (≈ $2.24 spendable after fees): €1,000 is far more than it can spend, €0.95 fits.
    await mockApi(page, { lamports: 40_000_000, settings: { currency: "EUR" } });
    await page.goto("/swipe");
    await connectTestWallet(page);
    await page
      .getByRole("button", { name: /^Snipe /, exact: false })
      .first()
      .click();
    const sheet = page.getByRole("dialog", { name: `Buy ${first.symbol}` });
    // Presets in euros (USD 1/5/10 → €0.93/€4.70/€9.30, rounded up to two significant figures).
    await expect(sheet.getByRole("button", { name: "€0.93", exact: true })).toBeVisible();
    const field = sheet.getByRole("textbox", { name: "Custom amount in EUR" });

    await field.fill("€1,000");
    await expect(sheet.getByText("That's more than your wallet can spend", { exact: false })).toBeVisible();
    await expect(sheet.getByText("Add SOL to buy")).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Add SOL to continue" })).toBeDisabled();
    await expect(sheet.getByRole("button", { name: /^Buy max \(€/ })).toBeVisible();

    await field.fill("0.5");
    await expect(sheet.getByText("Minimum is €0.93.", { exact: false })).toBeVisible();

    // A valid amount: the label is exactly what was typed, in euros (never a clamped number).
    await field.fill("€0,95");
    await expect(sheet.getByRole("button", { name: `Buy €0.95 of ${first.symbol}` })).toBeEnabled();
  });

  test("€120 is €120, and large orders need a second tap", async ({ page }) => {
    await installTestWallet(page);
    await mockApi(page, { lamports: 50_000_000_000, settings: { currency: "EUR" } });
    await page.goto("/swipe");
    await connectTestWallet(page);
    await page
      .getByRole("button", { name: /^Snipe /, exact: false })
      .first()
      .click();
    const sheet = page.getByRole("dialog", { name: `Buy ${first.symbol}` });
    const field = sheet.getByRole("textbox", { name: "Custom amount in EUR" });
    await field.fill("€120");
    await expect(sheet.getByRole("button", { name: `Buy €120 of ${first.symbol}` })).toBeEnabled();
    await expect(sheet.getByText("€120 · $1", { exact: false })).toBeVisible();

    await field.fill("1.000,50");
    const buy = sheet.getByRole("button", { name: `Buy €1,000.50 of ${first.symbol}` });
    await buy.click();
    await expect(sheet.getByText(`You're buying €1,000.50 of ${first.symbol}. Confirm?`)).toBeVisible();
    await expect(
      sheet.getByRole("button", { name: `Confirm: buy €1,000.50 of ${first.symbol}` }),
    ).toBeEnabled();
    expect(await page.evaluate(() => (window as unknown as { __signed?: number }).__signed ?? 0)).toBe(0);
  });

  test("High-risk only shows red tokens only; the switch says which list you're on", async ({ page }) => {
    const [g, y] = FEED.cards;
    const green = { ...g, safety: { ...g.safety, level: "green" as const, score: 94 } };
    const red = { ...y, safety: { ...y.safety, level: "red" as const, score: 20 } };
    await mockApi(page, { cards: [green, red] });
    await page.goto("/swipe");
    const safer = page.getByRole("radio", { name: /Safer/ });
    const risky = page.getByRole("radio", { name: /High-risk/ });
    await expect(safer).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("heading", { name: green.name, exact: true })).toBeVisible();
    await risky.click();
    await expect(risky).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("status").filter({ hasText: "Showing high-risk tokens only" })).toBeVisible();
    await expect(page.getByRole("heading", { name: red.name, exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: green.name, exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Back to safer + caution" }).click();
    await expect(safer).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("heading", { name: green.name, exact: true })).toBeVisible();
  });

  test("red tokens need an explicit risk acknowledgement", async ({ page }) => {
    const red = { ...first, safety: { ...first.safety, level: "red" as const, score: 20 } };
    await installTestWallet(page);
    await mockApi(page, { cards: [red, ...FEED.cards.slice(1)], settings: { showRisky: true } });
    await page.goto("/swipe");
    await connectTestWallet(page);
    await page
      .getByRole("button", { name: /^Snipe /, exact: false })
      .first()
      .click();
    const sheet = page.getByRole("dialog");
    const buy = sheet.getByRole("button", { name: new RegExp(`^Buy .* of ${first.symbol}`) });
    await expect(buy).toBeDisabled();
    await sheet.getByRole("checkbox").check();
    await expect(buy).toBeEnabled();
  });

  test("a failed swap shows a plain-English error", async ({ page }) => {
    await installTestWallet(page);
    await mockApi(page, { executeOk: false });
    await page.goto("/swipe");
    await connectTestWallet(page);
    await page
      .getByRole("button", { name: /^Snipe /, exact: false })
      .first()
      .click();
    const sheet = page.getByRole("dialog");
    await sheet.getByRole("button", { name: new RegExp(`^Buy .* of ${first.symbol}`) }).click();
    await expect(sheet.getByText(/Nothing was spent/)).toBeVisible();
  });
});

test.describe("tokenized stocks (RWA)", () => {
  const [spcx, nvdax] = FEED_RWA.cards;
  // Cards show "SpaceX", not "SpaceX (Backpack Securities)": the issuer has its own chip.
  // Card titles drop the issuer suffix the issuer chip shows (lib/rwa/displayName).
  const shown = (c: typeof spcx) => displayName(c!.name, c!.rwa.issuerName);

  test("switching class resets the view: Most liquid for tokenized assets, Trending for All and Memes", async ({
    page,
  }) => {
    await mockApi(page, { settings: { rwaNoticeSeen: true } });
    await page.goto("/swipe");
    const tab = (name: string) =>
      page.getByRole("tablist", { name: "Feed" }).getByRole("tab", { name, exact: true });
    const cls = (name: string) => page.getByRole("button", { name, exact: true });
    await cls("Stocks").click();
    await expect(tab("Most liquid")).toHaveAttribute("aria-selected", "true");
    await tab("Newest").click();
    await expect(tab("Newest")).toHaveAttribute("aria-selected", "true");
    for (const next of ["ETFs", "Commodities", "Pre-IPO"]) {
      await cls(next).click();
      await expect(tab("Most liquid")).toHaveAttribute("aria-selected", "true");
      await tab("Newest").click();
    }
    await cls("Memes & Long Tail").click();
    await expect(tab("Trending")).toHaveAttribute("aria-selected", "true");
    await tab("Fresh").click();
    await cls("All").click();
    await expect(tab("Trending")).toHaveAttribute("aria-selected", "true");
  });

  test("switch to Stocks → RWA card → swipe → buy sheet pays with USDC", async ({ page }) => {
    // US market open (Tue 11:00 New York): a closed market adds a note line, and at 375×812 the
    // card then makes room by hiding the stats row this test reads.
    await page.clock.setFixedTime(new Date("2026-12-08T16:00:00Z"));
    await installTestWallet(page);
    await mockApi(page, { usdcUnits: 25_000_000 });
    await page.goto("/swipe");
    await page.getByRole("button", { name: "Stocks", exact: true }).click();
    await expect(page.getByRole("tab", { name: "Top movers" })).toBeVisible();

    // One-time eligibility notice: informs, never blocks; dismiss it once.
    const notice = page.getByRole("note", { name: "Eligibility notice" });
    await expect(notice).toContainText("not for US persons");
    await notice.getByRole("button", { name: "Dismiss eligibility notice" }).click();
    await expect(notice).toBeHidden();

    // The RWA card: Quality (not Safety) score, issuer, fractional framing.
    const card = page.getByRole("heading", { name: shown(spcx), exact: true });
    await expect(card).toBeVisible();
    await expect(page.getByRole("img", { name: /^Quality Score \d+ out of 100/ }).first()).toBeVisible();
    await expect(page.getByText(spcx!.rwa.issuerName!, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/buys$/i).first()).toBeVisible();
    // "$1 buys 0.0077 SPCX": the amount always carries the symbol; stocks are bought, not sniped.
    await expect(page.getByText(new RegExp(`^[\\d.]+ ${spcx!.symbol}$`)).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^Buy \$1/ })).toBeVisible();

    // Swipe left (skip) → the next tokenized stock.
    await page.getByRole("button", { name: /^Skip/ }).click();
    await expect(page.getByRole("heading", { name: shown(nvdax), exact: true })).toBeVisible();

    await connectTestWallet(page);
    await page.getByRole("button", { name: /^Buy /, exact: false }).first().click();
    const sheet = page.getByRole("dialog", { name: `Buy ${nvdax!.symbol}` });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("radio", { name: "USDC" })).toHaveAttribute("aria-checked", "true");
    await expect(sheet.getByText("Quote by Jupiter")).toBeVisible();
    await expect(
      sheet.getByRole("button", { name: new RegExp(`^Buy .* of ${nvdax!.symbol}`) }),
    ).toBeEnabled();
  });

  test("without USDC the buy falls back to SOL and says so", async ({ page }) => {
    await installTestWallet(page);
    await mockApi(page, { settings: { rwaNoticeSeen: true } });
    await page.goto("/swipe");
    await page.getByRole("button", { name: "Stocks", exact: true }).click();
    await connectTestWallet(page);
    await page.getByRole("button", { name: /^Buy /, exact: false }).first().click();
    const sheet = page.getByRole("dialog", { name: `Buy ${spcx!.symbol}` });
    await expect(
      sheet.getByText("No USDC in your wallet, so this buy uses SOL.", { exact: false }),
    ).toBeVisible();
    await expect(sheet.getByText("In SOL")).toBeVisible();
  });

  test("the ticker follows the asset class: stocks only on the Stocks tab", async ({ page }) => {
    await mockApi(page, { settings: { rwaNoticeSeen: true } });
    await page.goto("/swipe?class=stock");
    const ticker = page.locator("[aria-label='Tokenized stocks on Solana']");
    await expect(ticker.getByRole("link").first()).toBeVisible();
    // Stock symbols (no "$" meme prefix), linking to asset pages.
    await expect(ticker.getByRole("link").first()).toHaveAttribute("href", /^\/asset\//);
    await expect(ticker.getByText(/^\$[A-Za-z]/)).toHaveCount(0);
  });

  test("Read all shows the whole 15-second read when it doesn't fit", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the summary is clamped only on short phone cards");
    await mockApi(page, { settings: { rwaNoticeSeen: true } });
    await page.goto("/swipe?class=stock");
    await expect(page.getByRole("heading", { name: shown(spcx), exact: true })).toBeVisible();
    await page
      .getByRole("button", { name: /^Read all/ })
      .first()
      .click();
    const read = page.getByRole("dialog", { name: /15-second read|AI summary/ });
    await expect(read).toBeVisible();
    // The full text, no "…".
    const text = await read.locator("p").first().innerText();
    expect(text.length).toBeGreaterThan(40);
    expect(text).not.toContain("…");
    await read.getByRole("button", { name: "Close" }).click();
    await expect(read).toBeHidden();
  });

  test("market-hours-only tokens can't be bought while the US market is closed", async ({ page }) => {
    await installTestWallet(page);
    await mockApi(page, { settings: { rwaNoticeSeen: true } });
    await page.goto("/swipe");
    await page.getByRole("button", { name: "Stocks", exact: true }).click();
    await expect(page.getByRole("heading", { name: shown(spcx), exact: true })).toBeVisible();
    await page.getByRole("button", { name: /^Skip/ }).click();
    await expect(page.getByRole("heading", { name: shown(nvdax), exact: true })).toBeVisible();
    await page.getByRole("button", { name: /^Skip/ }).click();
    await expect(page.getByRole("heading", { name: "Closed Market", exact: true })).toBeVisible();
    await connectTestWallet(page);
    await page.getByRole("button", { name: /^Buy /, exact: false }).first().click();
    const sheet = page.getByRole("dialog", { name: "Buy CLOSEDX" });
    await expect(sheet.getByText("Buys open when the US market opens.", { exact: false })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Opens with the US market" })).toBeDisabled();
  });
});

test.describe("RWA buyability", () => {
  const { restricted, noMarket } = FEED_RWA_VIEW_ONLY;
  const shownName = (c: { name: string; rwa: { issuerName: string | null } }) =>
    displayName(c.name, c.rwa.issuerName);

  test("the swipe deck only holds assets you can buy on Solana: no view-only switch", async ({ page }) => {
    const feedUrls: URL[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/feed?")) feedUrls.push(new URL(r.url()));
    });
    await mockApi(page, { settings: { rwaNoticeSeen: true } });
    await page.goto("/swipe?class=stock");
    await expect(page.getByRole("heading", { name: "SpaceX", exact: true })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: /view-only/i })).toHaveCount(0);
    for (const name of ["SpaceX", "NVIDIA", "Closed Market"]) {
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
      await page.getByRole("button", { name: /^Skip/ }).click();
    }
    // After the buyable ones, the deck ends: nothing restricted or without a market is dealt.
    await expect(page.getByRole("heading", { name: shownName(restricted), exact: true })).toHaveCount(0);
    await expect(page.getByText(/View only ·/)).toHaveCount(0);
    expect(feedUrls.length).toBeGreaterThan(0);
    expect(feedUrls.every((u) => !u.searchParams.has("viewOnly"))).toBe(true);
  });

  test("a card whose buy check failed after the feed loaded can't be bought; swipe right saves it", async ({
    page,
  }) => {
    await mockApi(page, { settings: { rwaNoticeSeen: true }, staleBlocked: true });
    await page.goto("/swipe?class=stock");
    await expect(page.getByRole("heading", { name: "SpaceX", exact: true })).toBeVisible();
    for (const name of ["SpaceX", "NVIDIA", "Closed Market"]) {
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
      await page.getByRole("button", { name: /^Skip/ }).click();
    }
    await expect(page.getByRole("heading", { name: shownName(restricted), exact: true })).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText("Saved — not buyable on Solana right now")).toBeVisible();
    // No buy sheet; the next card is the no-market one with its own disabled button.
    await expect(page.getByRole("dialog", { name: /^Buy / })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: shownName(noMarket), exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /^No Solana market yet/ })).toBeDisabled();
    await page.goto("/saved");
    await expect(
      page.getByRole("button", { name: `Remove ${restricted.symbol} from watchlist` }),
    ).toBeVisible();
  });

  test("a tab with nothing buyable explains why, and offers no view-only list", async ({ page }) => {
    await mockApi(page, { settings: { rwaNoticeSeen: true }, noBuyable: true });
    await page.goto("/swipe?class=stock");
    await expect(page.getByText("No stocks you can buy on Solana right now")).toBeVisible();
    await expect(page.getByRole("button", { name: /view-only/i })).toHaveCount(0);
  });

  test("buy sheet: USDC first, wallet test run, footnote and eligibility line", async ({ page }) => {
    await installTestWallet(page);
    await mockApi(page, { usdcUnits: 25_000_000, settings: { rwaNoticeSeen: true } });
    await page.goto("/swipe?class=stock");
    await connectTestWallet(page);
    await page.getByRole("button", { name: /^Buy \$1/ }).click();
    const sheet = page.getByRole("dialog", { name: /^Buy SPCX/ });
    await expect(sheet.getByRole("radio", { name: "USDC" })).toHaveAttribute("aria-checked", "true");
    await expect(sheet.getByText("You receive (est.)")).toBeVisible();
    await expect(sheet.getByText("Test run passed for your wallet", { exact: false })).toBeVisible();
    await expect(sheet.getByText("Data by CoinGecko API").first()).toBeVisible();
    await expect(sheet.getByText("not the shares themselves", { exact: false })).toBeVisible();
    await expect(sheet.getByText("aren't available in every country", { exact: false })).toBeVisible();
    await expect(sheet.getByRole("button", { name: /^Buy .* of SPCX/ })).toBeEnabled();
  });

  test("buy sheet blocks price impact above 3%", async ({ page }) => {
    await installTestWallet(page);
    await mockApi(page, {
      usdcUnits: 25_000_000,
      priceImpactPct: -4.2,
      swapMaxUsd: 0.8,
      settings: { rwaNoticeSeen: true },
    });
    await page.goto("/swipe?class=stock");
    await connectTestWallet(page);
    await page.getByRole("button", { name: /^Buy \$1/ }).click();
    const sheet = page.getByRole("dialog", { name: /^Buy SPCX/ });
    await expect(sheet.getByRole("alert").filter({ hasText: "Too large for this market" })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Too large for this market" })).toBeDisabled();
  });
});

test.describe("side panel lists rank the whole category", () => {
  test("Gainers asks the server for the tab's top 50 and links to the full list", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "The side panel is desktop-only.");
    await mockApi(page);
    const urls: URL[] = [];
    page.on("request", (r) => r.url().includes("/api/assets?") && urls.push(new URL(r.url())));
    await page.goto("/swipe");
    const rail = page.getByRole("complementary", { name: "What's happening" });
    await rail.getByRole("tab", { name: "Gainers" }).click();
    await expect
      .poll(() =>
        urls.some((u) => u.searchParams.get("sort") === "change24h" && u.searchParams.get("limit") === "50"),
      )
      .toBe(true);
    await expect(
      rail.getByText(new RegExp(`^Top \\d+ of ${ASSETS.total.toLocaleString("en-US")} `)),
    ).toBeVisible();
    await expect(rail.getByRole("link", { name: new RegExp(ASSETS.rows[0]!.name) }).first()).toBeVisible();
    await expect(rail.getByRole("link", { name: /See all/ })).toHaveAttribute(
      "href",
      /\/analyst\?.*sort=change24h/,
    );
  });
});

test.describe("Analyst mode", () => {
  const top = ASSETS.rows[0]!;

  /** Records every /api/assets request so we can check the filters and sort that were sent. */
  function recordAssetRequests(page: import("@playwright/test").Page) {
    const urls: URL[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/assets?")) urls.push(new URL(r.url()));
    });
    return urls;
  }

  test("desktop 1440: Stocks + green only → sort by volume → open detail", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop layout");
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page);
    const urls = recordAssetRequests(page);
    await page.goto("/analyst");

    await expect(page.getByRole("region", { name: "Market context" })).toContainText("Fear & greed");
    await page.getByRole("button", { name: "Stocks", exact: true }).click();
    await page.getByRole("combobox", { name: "Score level" }).selectOption("green");
    await expect
      .poll(() =>
        urls.some((u) => u.searchParams.get("class") === "stock" && u.searchParams.get("level") === "green"),
      )
      .toBe(true);

    const table = page.getByRole("table");
    await expect(table.getByRole("link", { name: new RegExp(top.name) })).toBeVisible();
    // Volume is the default sort (descending); clicking the header flips it, clicking again restores it.
    const volHeader = table.getByRole("columnheader", { name: /24h vol/i });
    await expect(volHeader).toHaveAttribute("aria-sort", "descending");
    await volHeader.getByRole("button").click();
    await expect(volHeader).toHaveAttribute("aria-sort", "ascending");
    await volHeader.getByRole("button").click();
    await expect(volHeader).toHaveAttribute("aria-sort", "descending");
    expect(urls.at(-1)!.searchParams.get("sort")).toBe("volume");

    await table.getByRole("link", { name: new RegExp(top.name) }).click();
    await expect(page).toHaveURL(new RegExp(`/asset/${top.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: ASSET_DETAIL.row.name })).toBeVisible();
    // Interactive chart: hovering reads out a price.
    const chart = page.getByLabel(new RegExp(`${ASSET_DETAIL.row.symbol} chart`));
    const box = (await chart.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await expect(chart.getByRole("status")).toBeVisible();
    await page.getByRole("radio", { name: "30d" }).click();
    await expect(page.getByRole("radio", { name: "30d" })).toHaveAttribute("aria-checked", "true");
  });

  test("mobile 375: cards, Stocks + green only → sort by volume → open detail", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "mobile layout");
    await page.setViewportSize({ width: 375, height: 812 });
    await mockApi(page);
    const urls = recordAssetRequests(page);
    await page.goto("/analyst");

    await page.getByRole("button", { name: "Stocks", exact: true }).click();
    await page.getByRole("combobox", { name: "Score level" }).selectOption("green");
    await page.getByRole("combobox", { name: "Sort by" }).selectOption("volume:desc");
    await expect
      .poll(() =>
        urls.some((u) => u.searchParams.get("class") === "stock" && u.searchParams.get("level") === "green"),
      )
      .toBe(true);
    expect(urls.at(-1)!.searchParams.get("sort")).toBe("volume");

    // Phones get cards, not the table.
    await expect(page.getByRole("table")).toBeHidden();
    const cards = page.getByRole("list", { name: "Screener results" });
    await cards.getByRole("link", { name: new RegExp(top.name) }).click();
    await expect(page).toHaveURL(new RegExp(`/asset/${top.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: ASSET_DETAIL.row.name })).toBeVisible();
  });

  test("star from the screener lands in the shared watchlist", async ({ page, isMobile }) => {
    await mockApi(page);
    await page.goto("/analyst");
    const scope = isMobile ? page.getByRole("list", { name: "Screener results" }) : page.getByRole("table");
    await scope.getByRole("button", { name: `Save ${top.symbol} to watchlist` }).click();
    await page.goto("/saved");
    const saved = page
      .getByRole("list", { name: "Saved tokens" })
      .getByRole("link", { name: new RegExp(top.name) });
    await expect(saved).toHaveAttribute("href", `/asset/${top.id}`);
    await expect(saved).toContainText("Quality: Strong");
  });

  test("Buyable on Solana: every row is Solana-buyable, so the column is a tick and there's no filter", async ({
    page,
    isMobile,
  }) => {
    await mockApi(page);
    const urls = recordAssetRequests(page);
    await page.goto("/analyst?class=stock");
    if (!isMobile) {
      await expect(page.getByRole("columnheader", { name: "Buyable on Solana" })).toBeVisible();
    } else {
      await expect(page.getByText(/Buyable on Solana: /).first()).toBeVisible();
    }
    await expect(page.getByText("✓ Buyable on Solana only")).toBeVisible();
    // The old "any / restricted / not on Solana" picker is gone: nothing unbuyable can be asked for.
    await expect(page.getByRole("combobox", { name: "Buyable on Solana" })).toHaveCount(0);
    await expect.poll(() => urls.length).toBeGreaterThan(0);
    // The server's default scope is "buyable"; the screener never widens it.
    expect(urls.every((u) => !u.searchParams.has("scope") && !u.searchParams.has("buyStatus"))).toBe(true);
  });

  test("filter menus show live counts, disable empty options, and highlight what's active", async ({
    page,
  }) => {
    await mockApi(page);
    const urls = recordAssetRequests(page);
    // Registered after mockApi, so it wins: the fixture plus the server's per-option counts.
    await page.route("**/api/assets?*", (r) =>
      r.fulfill({
        json: {
          ...ASSETS,
          facets: {
            level: { any: 12, green: 9, yellow: 3, red: 0 },
            issuer: { any: 12 },
            buyStatus: {
              any: 12,
              buyable: 12,
              restricted: 0,
              no_liquidity: 0,
              not_on_solana: 0,
              checking: 0,
            },
            minLiquidity: { "0": 12, "10000": 8, "100000": 5, "1000000": 2 },
            minVolume: { "0": 12, "10000": 10, "100000": 6, "1000000": 3 },
          },
        },
      }),
    );
    await page.goto("/analyst?class=stock");
    const liq = page.getByRole("combobox", { name: "Minimum Solana liquidity" });
    await expect(liq.locator("option", { hasText: "Liq ≥ $1M (2)" })).toHaveCount(1);

    await liq.selectOption("100000");
    await expect.poll(() => urls.some((u) => u.searchParams.get("minLiquidity") === "100000")).toBe(true);
    await expect(liq).toHaveClass(/ring-honey/);
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect(liq).toHaveValue("0");
    await expect(page.getByRole("button", { name: "Clear filters" })).toHaveCount(0);
  });

  test("analyst page is accessible", async ({ page }) => {
    await mockApi(page);
    await page.goto("/analyst");
    await expect(page.getByText(/of \d+ assets/)).toBeVisible();
    await expectAccessible(page);
  });
});

test.describe("Analyst P1: compare, CSV export, heatmap", () => {
  const [a, b] = [ASSETS.rows[0]!, ASSETS.rows[1]!];

  async function pickTwo(page: import("@playwright/test").Page, isMobile: boolean) {
    await page.goto("/analyst?class=stock&level=green");
    const scope = isMobile ? page.getByRole("list", { name: "Screener results" }) : page.getByRole("table");
    await scope.getByRole("button", { name: `Add ${a.symbol} to compare` }).click();
    await scope.getByRole("button", { name: `Add ${b.symbol} to compare` }).click();
    await expect(scope.getByRole("button", { name: `Remove ${a.symbol} from compare` })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const tray = page.getByRole("region", { name: "Compare tray" });
    await expect(tray.getByRole("list", { name: "Picked assets" }).getByRole("listitem")).toHaveCount(2);
    await tray.getByRole("link", { name: "Compare 2" }).click();
  }

  test("compare 2 assets: chart with readout, range switch, side-by-side table", async ({
    page,
    isMobile,
  }) => {
    await mockApi(page);
    const tfs: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/compare?")) tfs.push(new URL(r.url()).searchParams.get("tf") ?? "");
    });
    await pickTwo(page, isMobile);
    await expect(page).toHaveURL(new RegExp(`/analyst/compare\\?ids=${a.id},${b.id}`));
    await expect(page.getByRole("heading", { level: 1, name: "Compare" })).toBeVisible();

    const legend = page.getByRole("list", { name: "Legend" });
    await expect(legend).toContainText(COMPARE.rows[0]!.symbol);
    await expect(legend).toContainText(COMPARE.rows[1]!.symbol);

    // Keyboard readout on the chart.
    const chart = page.getByRole("img", { name: /% change over 7D/ });
    await chart.focus();
    await page.keyboard.press("ArrowLeft");
    const readout = page.getByRole("region", { name: "Price change chart" }).getByRole("status");
    await expect(readout).toContainText(COMPARE.rows[0]!.symbol);
    await expect(readout).toContainText("%");

    await page.getByRole("button", { name: "30D" }).click();
    await expect(page.getByRole("button", { name: "30D" })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => tfs.includes("30d")).toBe(true);
    await expect(page).toHaveURL(/tf=30d/);

    const table = page.getByRole("table", { name: "Side-by-side figures" });
    await expect(table.getByRole("rowheader", { name: "Solana liquidity" })).toBeVisible();
    await expect(
      table.getByRole("columnheader", { name: new RegExp(COMPARE.rows[1]!.symbol) }),
    ).toBeVisible();

    // Removing one leaves a single asset: the page asks for another pick.
    await table.getByRole("button", { name: `Remove ${COMPARE.rows[1]!.symbol} from compare` }).click();
    await expect(page.getByText("Pick 2 or 3 assets")).toBeVisible();
  });

  test("compare allows at most 3", async ({ page, isMobile }) => {
    await mockApi(page);
    await page.goto("/analyst?class=stock&level=green");
    const scope = isMobile ? page.getByRole("list", { name: "Screener results" }) : page.getByRole("table");
    for (const r of ASSETS.rows.slice(0, 3))
      await scope.getByRole("button", { name: `Add ${r.symbol} to compare` }).click();
    await scope.getByRole("button", { name: `Add ${ASSETS.rows[3]!.symbol} to compare` }).click();
    await expect(page.getByText("Compare up to 3 assets")).toBeVisible();
    await expect(page.getByRole("region", { name: "Compare tray" })).toContainText("3/3");
  });

  test("CSV export uses the current filters and starts with the CoinGecko line", async ({ page }) => {
    await mockApi(page);
    await page.goto("/analyst?class=stock&level=green");
    const link = page.getByRole("link", { name: "Export CSV" });
    const href = new URL((await link.getAttribute("href"))!, "http://x");
    expect(href.pathname).toBe("/api/export.csv");
    expect(href.searchParams.get("class")).toBe("stock");
    expect(href.searchParams.get("level")).toBe("green");
    expect(href.searchParams.has("cursor")).toBe(false);
    const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
    const text = await (await import("node:fs/promises")).readFile((await download.path())!, "utf8");
    expect(text.split("\r\n")[0]).toMatch(
      /^# Data by CoinGecko API — exported \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} UTC$/,
    );
  });

  test("category heatmap: cells, readout, groups, table view, link to screener", async ({ page }) => {
    await mockApi(page);
    const groups: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/market/heatmap?"))
        groups.push(new URL(r.url()).searchParams.get("group") ?? "");
    });
    await page.goto("/analyst");
    const section = page.getByRole("region", { name: "Category heatmap" });
    await section.scrollIntoViewIfNeeded();
    const map = section.getByRole("list", { name: /size is market cap/ });
    await expect(map.getByRole("link").first()).toBeVisible();

    const stock = HEATMAP.cells.find((c) => c.id === "tokenized-stock")!;
    const cell = map.getByRole("link", { name: new RegExp(`^${stock.name}:`) });
    await cell.focus();
    await expect(section.getByRole("status")).toContainText(stock.name);
    await expect(cell).toHaveAttribute("href", "/analyst?class=stock");

    await section.getByRole("button", { name: "Show as table" }).click();
    await expect(section.getByRole("table")).toContainText(HEATMAP.cells[0]!.name);
    await section.getByRole("button", { name: "Show as map" }).click();

    await section.getByRole("button", { name: "Memecoins" }).click();
    await expect.poll(() => groups.includes("memes")).toBe(true);
    await expect(section.getByRole("button", { name: "Memecoins" })).toHaveAttribute("aria-pressed", "true");
  });

  test("compare page is accessible", async ({ page }) => {
    await mockApi(page);
    await page.goto(`/analyst/compare?ids=${a.id},${b.id}&tf=7d`);
    await expect(page.getByRole("list", { name: "Legend" })).toBeVisible();
    await expectAccessible(page);
  });
});

test.describe("token & wallet pages", () => {
  test("token page shows chart, breakdown and holders", async ({ page }) => {
    await mockApi(page);
    await page.goto(`/token/${TOKEN.card.mint}?pool=${TOKEN.card.poolAddress}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(TOKEN.card.name);
    await expect(page.getByRole("region", { name: "Safety breakdown" })).toContainText("GeckoTerminal score");
    await expect(page.getByRole("tab", { name: "7d" })).toBeVisible();
    await expectAccessible(page);
  });

  test("token page copies a Blink link", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "clipboard permissions are Chromium-only in Playwright");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await mockApi(page);
    await page.goto(`/token/${TOKEN.card.mint}?pool=${TOKEN.card.poolAddress}`);
    await page.getByRole("button", { name: "Copy Blink link" }).click();
    await expect(page.getByText("Blink link copied")).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toContain("https://dial.to/?action=solana-action:");
    expect(decodeURIComponent(copied)).toContain(`/api/actions/buy/${TOKEN.card.mint}`);
  });

  test("share menu lists the apps and opens X with the Blink link", async ({ page, context }) => {
    await mockApi(page);
    await context.route("https://x.com/**", (r) => r.fulfill({ body: "ok" }));
    await page.goto(`/token/${TOKEN.card.mint}?pool=${TOKEN.card.poolAddress}`);
    await page.getByRole("button", { name: "Share", exact: true }).click();
    const menu = page.getByRole("list", { name: "Share to" });
    for (const app of ["X", "WhatsApp", "Telegram", "Facebook", "Reddit"]) {
      await expect(menu.getByRole("button", { name: `Share to ${app}` })).toBeVisible();
    }
    for (const app of ["Discord", "Instagram", "TikTok", "YouTube"]) {
      await expect(menu.getByRole("button", { name: `Copy link and open ${app}` })).toBeVisible();
    }
    const [popup] = await Promise.all([
      page.waitForEvent("popup"),
      menu.getByRole("button", { name: "Share to X" }).click(),
    ]);
    const url = decodeURIComponent(popup.url());
    expect(url).toContain("x.com/intent/post");
    expect(url).toContain(`dial.to/?action=solana-action:`);
  });

  test("invalid token address is handled", async ({ page }) => {
    await mockApi(page);
    await page.goto("/token/not-a-mint");
    await expect(page.getByText("That isn't a valid token address.")).toBeVisible();
  });

  test("check any wallet shows PnL and risk", async ({ page }) => {
    await mockApi(page);
    await page.goto("/wallet");
    await page.getByRole("tab", { name: "Check a wallet" }).click();
    await page.getByLabel("Solana wallet address").fill("EyjaajvTyS2TEaqSmHpQfTCGmmrVa4wL6Zk4kHd2MRuz");
    await page.getByRole("button", { name: "Check" }).click();
    await expect(page.getByText("Realized P&L").first()).toBeVisible();
    await expect(page.getByRole("region", { name: "Risk check" })).toBeVisible();
    await expectAccessible(page);
  });
});
