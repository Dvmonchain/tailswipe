// node e2e/manual/lagos-shots.mjs <outPrefix> [base] — first-visit screenshots as a Lagos user (auto NGN)
import { chromium } from "@playwright/test";
const [prefix, base = "http://localhost:3100"] = process.argv.slice(2);
const b = await chromium.launch();
for (const [name, w, h, mobile] of [
  ["375", 375, 812, true],
  ["1440", 1440, 900, false],
]) {
  const ctx = await b.newContext({
    viewport: { width: w, height: h },
    timezoneId: "Africa/Lagos",
    locale: "en-NG",
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
  });
  const p = await ctx.newPage();
  await p.goto(base + "/");
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `${prefix}-home-${name}.png` });
  await p.waitForTimeout(2300); // other half of the NOPE/SNIPE loop
  await p.screenshot({ path: `${prefix}-home-${name}-b.png` });
  if (mobile) {
    await p.evaluate(() => window.scrollTo(0, 820));
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${prefix}-home-${name}-preview.png` });
  }
  await p.addInitScript(() =>
    localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ onboarded: true })),
  );
  await p.goto(base + "/swipe");
  await p.waitForTimeout(5000);
  await p.screenshot({ path: `${prefix}-swipe-${name}.png` });
  await ctx.close();
}
await b.close();
