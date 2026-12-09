// node e2e/manual/nav-shots.mjs <outPrefix> [base]
import { chromium } from "@playwright/test";
const [prefix, base = "http://localhost:3100"] = process.argv.slice(2);
const b = await chromium.launch();
for (const [name, vw, vh, mobile] of [
  ["d", 1440, 900, false],
  ["m", 375, 812, true],
]) {
  const p = await b.newPage({
    viewport: { width: vw, height: vh },
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: mobile ? 2 : 1,
  });
  await p.goto(base + "/");
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${prefix}-${name}-header.png`, clip: { x: 0, y: 0, width: vw, height: 160 } });
  const nav = (label) => p.getByRole("link", { name: label, exact: true }).locator("visible=true").first();
  for (const round of [1, 2]) {
    await nav("How it works").click();
    await p.waitForTimeout(1200);
    const how = await p.evaluate(() =>
      Math.round(document.getElementById("how-it-works").getBoundingClientRect().top),
    );
    await nav("Watchlist").click();
    await p.waitForTimeout(1200);
    const wl = await p.evaluate(() =>
      Math.round(document.getElementById("watchlist").getBoundingClientRect().top),
    );
    console.log(
      name,
      "round",
      round,
      "how-it-works top",
      how,
      "watchlist top",
      wl,
      "url",
      p.url().replace(base, ""),
    );
    if (round === 1) await p.screenshot({ path: `${prefix}-${name}-watchlist.png` });
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(400);
  }
  if (!mobile) {
    const btn = p.getByRole("main").getByRole("link", { name: "Start swiping" }).first();
    await btn.hover();
    await p.waitForTimeout(800);
    const box = await btn.boundingBox();
    await p.screenshot({
      path: `${prefix}-${name}-start-hover.png`,
      clip: { x: box.x - 30, y: box.y - 30, width: box.width + 60, height: box.height + 60 },
    });
  }
  await p.close();
}
await b.close();
