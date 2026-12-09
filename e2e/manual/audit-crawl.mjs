// Read-only audit crawl: every route at phone + desktop. Usage: node e2e/manual/audit-crawl.mjs <outDir>
import { chromium } from "@playwright/test";
const out = process.argv[2];
const BASE = "http://localhost:3100";
const routes = [
  "/",
  "/swipe",
  "/swipe?tab=stocks",
  "/analyst",
  "/analyst/compare?ids=coinbase-xstock,tesla-xstock",
  "/asset/coinbase-xstock",
  "/token/h649hRTwuLGWh68BzEq8EZqburVdLoiX8ckRcV3pump",
  "/wallet",
  "/saved",
  "/how-it-works",
];
const sizes = { phone: { width: 375, height: 812 }, desktop: { width: 1440, height: 900 } };
const b = await chromium.launch();
const results = [];
for (const [sname, vp] of Object.entries(sizes)) {
  const ctx = await b.newContext({ viewport: vp });
  // skip onboarding so pages render their content
  await ctx.addInitScript(() => {
    try {
      if (!localStorage.getItem("tailswipe:settings:v1"))
        localStorage.setItem(
          "tailswipe:settings:v1",
          JSON.stringify({ onboarded: true, currency: "USD", currencyChosen: true }),
        );
    } catch {}
  });
  for (const r of routes) {
    const p = await ctx.newPage();
    const errs = [];
    const failed = [];
    p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 160)));
    p.on("pageerror", (e) => errs.push("PAGEERROR " + String(e).slice(0, 160)));
    p.on("requestfailed", (q) => {
      const u = q.url();
      if (!u.includes("_next/webpack-hmr")) failed.push(`${q.failure()?.errorText} ${u.slice(0, 120)}`);
    });
    p.on("response", (s) => s.status() >= 400 && failed.push(`${s.status()} ${s.url().slice(0, 120)}`));
    let status = 0;
    try {
      const resp = await p.goto(BASE + r, { waitUntil: "load", timeout: 45000 });
      status = resp?.status() ?? 0;
      await p.waitForTimeout(6000);
    } catch (e) {
      errs.push("NAV " + String(e).slice(0, 120));
    }
    const info = await p
      .evaluate(() => ({
        url: location.pathname,
        attribution: document.body.textContent.replace(/\s+/g, " ").includes("Data by CoinGecko API"),
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
        h1: document.querySelector("h1,h2")?.textContent?.slice(0, 60) ?? null,
        unlabeled: [...document.querySelectorAll("button,a,[role=button]")].filter(
          (el) =>
            !(el.textContent || "").trim() &&
            !el.getAttribute("aria-label") &&
            !el.getAttribute("title") &&
            !el.querySelector("img[alt]:not([alt=''])"),
        ).length,
      }))
      .catch(() => ({}));
    const name = `${sname}${r.replace(/[^a-z0-9]+/gi, "_")}`.slice(0, 80);
    await p.screenshot({ path: `${out}/${name}.png` }).catch(() => {});
    results.push({ size: sname, route: r, status, ...info, errs, failed });
    await p.close();
  }
  await ctx.close();
}
await b.close();
console.log(JSON.stringify(results, null, 1));
