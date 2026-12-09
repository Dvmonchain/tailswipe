// node e2e/manual/share-shots.mjs <outPrefix> [base]
import { chromium } from "@playwright/test";
const [prefix, base = "http://localhost:3100"] = process.argv.slice(2);
const b = await chromium.launch();
for (const [name, vw, vh, mobile] of [
  ["d", 1440, 900, false],
  ["m", 375, 812, true],
]) {
  const p = await b.newPage({
    viewport: { width: vw, height: vh },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: 2,
  });
  await p.addInitScript(() =>
    localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ onboarded: true })),
  );
  await p.goto(base + "/swipe");
  await p.waitForTimeout(4000);
  if (mobile) {
    await p.getByRole("button", { name: "Token details (up arrow)" }).click();
    await p.waitForTimeout(900);
  }
  await p.getByRole("button", { name: "Share", exact: true }).locator("visible=true").first().click();
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${prefix}-${name}.png` });
  await p.close();
}
await b.close();
