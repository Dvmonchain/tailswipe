// Screenshot the Analyst filter bar with an active filter. Usage: node e2e/manual/analyst-filters-shot.mjs <out.png>
import { chromium } from "@playwright/test";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() =>
  localStorage.setItem(
    "tailswipe:settings:v1",
    JSON.stringify({ onboarded: true, currency: "USD", currencyChosen: true }),
  ),
);
const p = await ctx.newPage();
await p.goto("http://localhost:3100/analyst?class=stock", { waitUntil: "load" });
await p.waitForTimeout(5000);
await p.selectOption('select[aria-label="Minimum Solana liquidity"]', "100000");
await p.waitForTimeout(2500);
const opts = await p
  .locator("select")
  .evaluateAll((els) =>
    els.map((e) => [
      e.getAttribute("aria-label"),
      [...e.options].map((o) => (o.disabled ? "[off] " : "") + o.text),
    ]),
  );
console.log(JSON.stringify(opts, null, 1));
console.log(await p.locator("text=/of [0-9,]+ assets/").first().textContent());
await p.screenshot({ path: process.argv[2], clip: { x: 0, y: 0, width: 1440, height: 420 } });
await b.close();
