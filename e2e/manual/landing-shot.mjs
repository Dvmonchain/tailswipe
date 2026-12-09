// Landing page screenshots: full page at 1440 and 390, plus viewport-height slices for reading.
// Usage: node e2e/manual/landing-shot.mjs <out-prefix>
import { chromium } from "@playwright/test";
const out = process.argv[2];
const b = await chromium.launch();
for (const [name, w, h, dpr] of [
  ["desktop", 1440, 900, 1],
  ["mobile", 390, 844, 1],
]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  p.on("pageerror", (e) => console.log(name, "pageerror", e.message));
  await p.goto("http://localhost:3100/", { waitUntil: "networkidle" });
  // Scroll through so scroll-driven sections and lazy parts render.
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  const slices = [];
  for (let y = 0, i = 0; y < H; y += h, i++) {
    await p.evaluate((y) => window.scrollTo(0, y), y);
    await p.waitForTimeout(700);
    const f = `${out}-${name}-${String(i).padStart(2, "0")}.png`;
    await p.screenshot({ path: f });
    slices.push(f);
  }
  console.log(name, "height", H, "slices", slices.length);
  await p.close();
}
await b.close();
