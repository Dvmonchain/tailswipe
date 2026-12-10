// Measures the /asset page content box vs the sidebar at several widths and saves screenshots.
// Usage: node e2e/manual/layout-measure.mjs <out-dir> [path]
import { chromium } from "@playwright/test";
const out = process.argv[2];
const path = process.argv[3] ?? "/asset/state-street-spdr-s-p-500-etf-trust-backpack-securities";
const b = await chromium.launch();
for (const w of [1024, 1280, 1440, 1920]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } });
  await p.addInitScript(() =>
    localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ onboarded: true })),
  );
  await p.goto(`http://localhost:3100${path}`, { waitUntil: "networkidle" });
  await p.waitForTimeout(1500);
  const m = await p.evaluate(() => {
    const main = document.querySelector("main");
    const r = main?.getBoundingClientRect();
    const side = [...document.querySelectorAll("nav, aside")]
      .map((e) => {
        const x = e.getBoundingClientRect();
        return {
          tag: e.tagName,
          cls: e.className.toString().slice(0, 60),
          l: Math.round(x.left),
          r: Math.round(x.right),
          w: Math.round(x.width),
          h: Math.round(x.height),
        };
      })
      .filter((x) => x.h > 300);
    const chain = [];
    for (let e = main; e && e !== document.body; e = e.parentElement) {
      const x = e.getBoundingClientRect();
      chain.push(
        `${e.tagName}.${e.className.toString().slice(0, 70)} [${Math.round(x.left)}..${Math.round(x.right)}]`,
      );
    }
    return {
      main: r && { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) },
      side,
      chain,
    };
  });
  console.log(w, JSON.stringify(m, null, 1));
  await p.screenshot({ path: `${out}/layout-${w}.png` });
  await p.close();
}
await b.close();
