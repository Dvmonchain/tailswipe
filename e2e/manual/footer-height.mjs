// Swipe footer height at phone widths. Usage: node e2e/manual/footer-height.mjs
import { chromium } from "@playwright/test";
const b = await chromium.launch();
for (const w of [320, 360, 375, 414]) {
  const c = await b.newContext({ viewport: { width: w, height: 812 } });
  await c.addInitScript(() =>
    localStorage.setItem(
      "tailswipe:settings:v1",
      JSON.stringify({ onboarded: true, currency: "USD", currencyChosen: true }),
    ),
  );
  const p = await c.newPage();
  await p.goto("http://localhost:3100/swipe");
  await p.waitForTimeout(3000);
  const h = await p
    .locator("footer")
    .last()
    .evaluate((el) => Math.round(el.getBoundingClientRect().height));
  console.log(w, "footer px", h);
  await c.close();
}
await b.close();
