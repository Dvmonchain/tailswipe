import { chromium } from "@playwright/test";
const out = process.argv[2];
const b = await chromium.launch();
const p = await b.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 3,
  reducedMotion: "reduce",
});
await p.goto("http://localhost:3100/", { waitUntil: "networkidle" });
await p.locator("#how-it-works").scrollIntoViewIfNeeded();
await p.waitForTimeout(1500);
await p
  .locator('svg[aria-label="Talia the gecko, TSN anchor"]')
  .first()
  .screenshot({ path: `${out}-anchor.png` });
const av = p.locator("#how-it-works article svg.rounded-full").first();
await av.screenshot({ path: `${out}-avatar.png` });
await b.close();
console.log("ok");
