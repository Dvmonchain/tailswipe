// Scroll the Tesla ranking through the viewport and snapshot it at each step (down, then back up).
// Usage: node e2e/manual/scroll-steps.mjs <out-prefix> [width]
import { chromium } from "@playwright/test";
const [out, w = "1440"] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: Number(w), height: 900 } });
p.on("pageerror", (e) => console.log("pageerror", e.message));
await p.goto("http://localhost:3100/", { waitUntil: "networkidle" });
const list = p.getByRole("list", { name: "Tesla tokens on Solana by Quality Score" });
await list.getByRole("link").first().waitFor({ timeout: 60000 });
const top = await list.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
const h = await list.evaluate((el) => el.getBoundingClientRect().height);
const card = list.locator("xpath=..");
const ys = [0.15, 0.4, 0.65, 0.95, 0.4, 0.1].map((f) => top - 900 * 0.85 + f * (h + 900 * 0.5));
for (const [i, y] of ys.entries()) {
  await p.evaluate((y) => window.scrollTo(0, y), y);
  await p.waitForTimeout(900);
  await card.screenshot({ path: `${out}-${i}.png` });
}
await b.close();
