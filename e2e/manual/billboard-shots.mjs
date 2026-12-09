// node e2e/manual/billboard-shots.mjs <outPrefix> [base]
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
  const sec = p.locator("section[aria-labelledby='features-title']");
  await sec.evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
  await p.waitForTimeout(2200);
  await sec.screenshot({ path: `${prefix}-${name}-full.png` });
  if (!mobile) {
    // hover the bottom-left panel (find a visible copy under the pointer)
    const frame = sec.locator("div[aria-hidden][style*='aspect-ratio']");
    const box = await frame.boundingBox();
    await p.mouse.move(box.x + box.width * 0.36, box.y + box.height * 0.6, { steps: 8 });
    await p.waitForTimeout(1600);
    await frame.screenshot({ path: `${prefix}-${name}-hover.png` });
  }
  await p.close();
}
await b.close();
