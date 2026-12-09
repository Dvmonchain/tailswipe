// The three story cards under the hero: rest, hover, phone. Usage: node e2e/manual/pillars-shot.mjs <outPrefix>
import { chromium } from "@playwright/test";
const prefix = process.argv[2];
const b = await chromium.launch();
for (const [name, w, h] of [
  ["d", 1440, 900],
  ["m", 375, 812],
]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await p.goto("http://localhost:3100/");
  const sec = p.locator("section[aria-labelledby='pillars-h']");
  await sec.scrollIntoViewIfNeeded();
  await p.waitForTimeout(4000);
  await sec.screenshot({ path: `${prefix}-${name}.png` });
  if (name === "d") {
    const r = await sec.locator("a").evaluateAll((as) =>
      as.map((a) => {
        const s = [...a.querySelectorAll("span")].find((x) => x.textContent.trim() === "See how");
        return Math.round(s.getBoundingClientRect().top);
      }),
    );
    console.log("See how tops", r);
    await sec.locator("a").nth(1).hover();
    await p.waitForTimeout(900);
    await sec.screenshot({ path: `${prefix}-${name}-hover.png` });
  }
  await p.close();
}
await b.close();
