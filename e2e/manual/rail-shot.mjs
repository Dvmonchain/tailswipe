// Side panel lists + RWA Newest. Usage: node e2e/manual/rail-shot.mjs <outPrefix> [tab]
import { chromium } from "@playwright/test";
const [prefix, tab = "ETFs"] = process.argv.slice(2);
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
await c.addInitScript(() =>
  localStorage.setItem(
    "tailswipe:settings:v1",
    JSON.stringify({ onboarded: true, currency: "USD", currencyChosen: true, rwaNoticeSeen: true }),
  ),
);
const p = await c.newPage();
await p.goto("http://localhost:3100/swipe");
await p.waitForTimeout(3000);
await p.getByRole("button", { name: tab, exact: true }).click();
await p.getByRole("tab", { name: "Newest" }).first().click();
await p.waitForTimeout(5000);
await p.screenshot({ path: `${prefix}-newest.png` });
const rail = p.getByRole("complementary", { name: "What's happening" });
for (const v of ["Gainers", "Newest", "Safest"]) {
  await rail.getByRole("tab", { name: v }).click();
  await p.waitForTimeout(3500);
  const head = await rail.locator("p").first().textContent();
  const n = await rail.getByRole("link").count();
  console.log(v, "|", head?.trim(), "| links", n);
  await rail.screenshot({ path: `${prefix}-rail-${v}.png` });
}
await b.close();
