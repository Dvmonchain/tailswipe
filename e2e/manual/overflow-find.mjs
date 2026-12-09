// Lists elements wider than the viewport. Usage: node e2e/manual/overflow-find.mjs <path> [width]
import { chromium } from "@playwright/test";
const [path, w = "375"] = process.argv.slice(2);
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: Number(w), height: 812 } });
await ctx.addInitScript(() =>
  localStorage.setItem(
    "tailswipe:settings:v1",
    JSON.stringify({ onboarded: true, currency: "USD", currencyChosen: true }),
  ),
);
const p = await ctx.newPage();
await p.goto("http://localhost:3100" + path, { waitUntil: "load" });
await p.waitForTimeout(6000);
const r = await p.evaluate(() => {
  const W = window.innerWidth;
  return {
    sw: document.documentElement.scrollWidth,
    hits: [...document.querySelectorAll("body *")]
      .filter((el) => {
        if (el.getBoundingClientRect().right <= W + 1) return false;
        for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
          const o = getComputedStyle(a);
          if (o.overflowX !== "visible" || o.overflow === "hidden" || o.overflow === "clip") return false;
        }
        return true;
      })
      .slice(0, 12)
      .map(
        (el) =>
          `${el.tagName}.${String(el.className).slice(0, 70)} right=${Math.round(el.getBoundingClientRect().right)} text=${(el.textContent || "").slice(0, 40)}`,
      ),
  };
});
console.log(JSON.stringify(r, null, 1));
await b.close();
