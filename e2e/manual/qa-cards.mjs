// QA screenshots of a meme card and a stock card at several widths, as a visitor in Lagos sees them
// (currency auto-detected from the timezone, onboarding done). Runs against the local dev server.
// Usage: node e2e/manual/qa-cards.mjs <out-dir> [widths=375,768,1440] [classes=meme,stock]
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [out, w = "375,768,1440", cls = "meme,stock"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const HEIGHT = { 320: 640, 375: 812, 414: 896, 768: 1024, 1024: 768, 1280: 800, 1440: 900 };
const b = await chromium.launch();
for (const width of w.split(",").map(Number)) {
  for (const c of cls.split(",")) {
    const ctx = await b.newContext({
      viewport: { width, height: HEIGHT[width] ?? 900 },
      timezoneId: "Africa/Lagos",
      locale: "en-NG",
    });
    await ctx.addInitScript(() =>
      localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ onboarded: true, rwaNoticeSeen: true })),
    );
    const p = await ctx.newPage();
    p.on("pageerror", (e) => console.log(width, c, "pageerror", e.message));
    await p.goto(`http://localhost:3100/swipe?class=${c}`, { waitUntil: "networkidle" });
    await p.locator("section[aria-label$='tokens'] h2").first().waitFor({ timeout: 90_000 });
    await p.waitForTimeout(3500);
    await p.screenshot({ path: `${out}/${c}-card-${width}.png` });
    await ctx.close();
  }
}
await b.close();
console.log("done");
