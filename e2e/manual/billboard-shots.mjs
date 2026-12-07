// node e2e/manual/billboard-shots.mjs <outPrefix> [base]
import { chromium } from "@playwright/test";
const [prefix, base = "http://localhost:3100"] = process.argv.slice(2);
const b = await chromium.launch();
for (const [name, vw, vh, mobile] of [["d", 1440, 900, false], ["m", 375, 812, true]]) {
  const p = await b.newPage({ viewport: { width: vw, height: vh }, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  await p.goto(base + "/");
  await p.waitForTimeout(1500);
  const sec = p.locator("section[aria-labelledby='features-title']");
  await sec.evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
  await p.waitForTimeout(2200);
  await p.screenshot({ path: `${prefix}-${name}-top.png` });
  if (!mobile) {
    const panel = sec.locator("li[data-i='3']");
    const box = await panel.boundingBox();
    await p.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.3, { steps: 8 });
    await p.waitForTimeout(1600);
    await sec.screenshot({ path: `${prefix}-${name}-hover.png` });
  } else {
    await p.evaluate(() => window.scrollBy(0, 700));
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `${prefix}-m-mid.png` });
    await sec.screenshot({ path: `${prefix}-m-full.png` });
  }
  await p.close();
}
await b.close();
