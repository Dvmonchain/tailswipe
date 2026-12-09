import { chromium } from "@playwright/test";
const b = await chromium.launch();
for (const [vw, vh] of [
  [1440, 900],
  [375, 812],
]) {
  const p = await b.newPage({ viewport: { width: vw, height: vh } });
  await p.goto("http://localhost:3100/");
  await p.waitForTimeout(2000);
  const link = p.locator("header a[href='#how-it-works'], nav a[href='#how-it-works']").first();
  console.log(vw, "visible", await link.isVisible().catch(() => "n/a"));
  const before = await p.evaluate(() => [
    scrollY,
    document.scrollingElement.scrollHeight,
    getComputedStyle(document.body).overflow,
    getComputedStyle(document.documentElement).overflow,
  ]);
  await link.click({ timeout: 3000 }).catch((e) => console.log("click err", e.message.split("\n")[0]));
  await p.waitForTimeout(1500);
  const after = await p.evaluate(() => [
    scrollY,
    location.hash,
    document.getElementById("how-it-works")?.getBoundingClientRect().top,
  ]);
  console.log(vw, before, after);
  await p.close();
}
await b.close();
