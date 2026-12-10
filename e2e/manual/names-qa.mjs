// Long-name QA: screenshots at 320/375/414/768/1024/1440 into docs/qa/names/, and a report of any
// text actually cut with "…" (text-overflow: ellipsis and overflowing). Usage: node e2e/manual/names-qa.mjs
import { chromium } from "@playwright/test";
const BASE = "http://localhost:3100";
const OUT = "docs/qa/names";
const SPY = "/asset/state-street-spdr-s-p-500-etf-trust-backpack-securities";
const LONG = "/asset/spdr-s-p-oil-gas-exploration-production-etf-xstock";

const cutText = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("body *")]
      .filter((e) => {
        const cs = getComputedStyle(e);
        if (cs.textOverflow !== "ellipsis" || e.children.length > 3) return false;
        const r = e.getBoundingClientRect();
        if (!r.width || cs.visibility === "hidden") return false;
        if (e.closest(".ts-marquee,[aria-hidden=true],.sr-only")) return false;
        return e.scrollWidth > e.clientWidth + 1;
      })
      .map((e) => `${e.tagName.toLowerCase()}: ${e.textContent.trim().slice(0, 70)}`),
  );

const b = await chromium.launch();
const report = [];
for (const w of [320, 375, 414, 768, 1024, 1440]) {
  const ctx = await b.newContext({ viewport: { width: w, height: w < 768 ? 812 : 900 } });
  await ctx.addInitScript(() =>
    localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ onboarded: true, rwaNoticeSeen: true })),
  );
  const p = await ctx.newPage();
  const shot = async (name) => {
    await p.screenshot({ path: `${OUT}/${name}-${w}.png` });
    const cut = await cutText(p);
    report.push(`${w} ${name}: ${cut.length ? cut.join(" | ") : "no cut text"}`);
  };

  // Detail pages (the reported SPY title, and the longest stripped name).
  await p.goto(BASE + SPY, { waitUntil: "load" });
  await p.waitForTimeout(2500);
  await shot("asset-spy");
  // Buy sheet title
  const buy = p.getByRole("button", { name: /^Buy SPY$/ });
  if (await buy.isEnabled().catch(() => false)) {
    await buy.click();
    await p.waitForTimeout(1200);
    await shot("buysheet-spy");
    await p.keyboard.press("Escape");
  }
  await p.goto(BASE + LONG, { waitUntil: "load" });
  await p.waitForTimeout(2500);
  await shot("asset-longest");

  console.log("search at", w);
  // Search results
  await p.goto(BASE + "/swipe", { waitUntil: "load" });
  await p.waitForTimeout(1500);
  const box = p.locator("input[role=combobox]:visible").first();
  for (let i = 0; i < 5 && !(await box.isVisible()); i++) {
    if (w < 1024)
      await p
        .getByRole("button", { name: "Search tokens" })
        .click()
        .catch((e) => console.log("btn", e.message.slice(0, 120)));
    await p.waitForTimeout(800);
  }
  await box.click();
  await box.fill("S&P 500");
  await p
    .getByText("See all", { exact: false })
    .first()
    .waitFor({ timeout: 20000 })
    .catch(() => {});
  await p.waitForTimeout(600);
  await shot("search-sp500");
  await p.keyboard.press("Escape");

  // Analyst table with long names
  await p.goto(BASE + "/analyst?tab=etf&q=oil", { waitUntil: "load" });
  await p.waitForTimeout(1500);
  await shot("analyst-oil");

  // Swipe card (ETF deck)
  await p.goto(BASE + "/swipe?class=etf", { waitUntil: "load" });
  await p.waitForTimeout(2500);
  await shot("swipe-etf");
  await ctx.close();
}
await b.close();
console.log(report.join("\n"));
