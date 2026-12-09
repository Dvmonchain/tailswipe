// E4 screenshots (heatmap, compare tray, compare page) at 1440 and 375.
// Usage: node e2e/manual/e4-shot.mjs <out-prefix> <compare ids>
import { chromium } from "@playwright/test";
const out = process.argv[2];
const ids = process.argv[3];
const b = await chromium.launch();
for (const [name, w, h] of [
  ["desktop", 1440, 1000],
  ["mobile", 375, 812],
]) {
  const p = await b.newPage({
    viewport: { width: w, height: h },
    deviceScaleFactor: name === "mobile" ? 2 : 1,
  });
  await p.addInitScript(() =>
    localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ onboarded: true, rwaNoticeSeen: true })),
  );
  p.on("pageerror", (e) => console.log(name, "pageerror", e.message));
  p.on("console", (m) => m.type() === "error" && console.log(name, "console", m.text().slice(0, 160)));
  await p.goto("http://localhost:3100/analyst?class=stock", { waitUntil: "networkidle" });
  await p.waitForTimeout(1500);
  const cmp = p.getByRole("button", { name: /to compare/ });
  await cmp.nth(0).click();
  await cmp.nth(1).click();
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}-tray-${name}.png` });
  const heat = p.getByRole("heading", { name: "Category heatmap" });
  await heat.scrollIntoViewIfNeeded();
  await p.waitForTimeout(1500);
  const box = p.locator("section", { has: heat });
  await box.screenshot({ path: `${out}-heatmap-${name}.png` });
  await p.goto(`http://localhost:3100/analyst/compare?ids=${ids}&tf=7d`, { waitUntil: "networkidle" });
  await p.waitForTimeout(2000);
  const chart = p.getByRole("img", { name: /% change over/ });
  const bb = await chart.boundingBox();
  if (bb) await p.mouse.move(bb.x + bb.width * 0.6, bb.y + bb.height / 2);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}-compare-${name}.png`, fullPage: true });
  await p.close();
}
await b.close();
console.log("ok");
