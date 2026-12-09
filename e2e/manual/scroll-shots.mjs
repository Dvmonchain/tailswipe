// node e2e/manual/scroll-shots.mjs <url> <outPrefix> <width> <height>
// Captures the landing broadcast segment by segment, then the footer.
import { chromium } from "@playwright/test";
const [url, prefix, w = "1440", h = "900"] = process.argv.slice(2);
const b = await chromium.launch({
  args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
await p.goto(url);
await p.waitForTimeout(2500);
const n = await p.locator("[data-seg]").count();
for (const i of (process.env.SEGS ?? "0,1,2,3,4,5")
  .split(",")
  .map(Number)
  .filter((i) => i < n)) {
  await p
    .locator(`[data-seg="${i}"]`)
    .evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await p.waitForTimeout(Number(process.env.WAIT ?? 2600));
  await p.screenshot({ path: `${prefix}-seg${i}.png` });
}
await p.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
await p.waitForTimeout(3000);
await p.screenshot({ path: `${prefix}-footer.png` });
await b.close();
