// Repro: change each Analyst filter and report the result count. Usage: node e2e/manual/analyst-filters.mjs [tab]
import { chromium, webkit } from "@playwright/test";
const tab = process.argv[2] ?? "";
const b = await (process.env.ENGINE === "webkit" ? webkit : chromium).launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() =>
  localStorage.setItem(
    "tailswipe:settings:v1",
    JSON.stringify({ onboarded: true, currency: "USD", currencyChosen: true }),
  ),
);
const p = await ctx.newPage();
const reqs = [];
p.on(
  "request",
  (r) => r.url().includes("/api/assets") && reqs.push(decodeURIComponent(r.url().split("?")[1])),
);
await p.goto("http://localhost:3100/analyst" + (tab ? `?tab=${tab}` : ""), { waitUntil: "load" });
await p.waitForTimeout(5000);
const count = async () =>
  (
    await p
      .locator("text=/of [0-9,]+/")
      .first()
      .textContent()
      .catch(() => "?")
  )?.trim();
console.log("start", p.url(), await count());
const sels = await p
  .locator("select")
  .evaluateAll((els) =>
    els.map((e) => ({ label: e.getAttribute("aria-label"), opts: [...e.options].map((o) => o.value) })),
  );
console.log(JSON.stringify(sels));
for (const s of sels) {
  if (/sort/i.test(s.label)) continue;
  for (const v of s.opts.slice(1, 4)) {
    reqs.length = 0;
    await p.selectOption(`select[aria-label="${s.label}"]`, v);
    await p.waitForTimeout(2500);
    console.log(
      s.label,
      "=",
      v,
      "->",
      await count(),
      "| url",
      new URL(p.url()).search,
      "| req",
      reqs.at(-1)?.slice(0, 160),
    );
  }
  await p.selectOption(`select[aria-label="${s.label}"]`, s.opts[0]);
  await p.waitForTimeout(1500);
}
await b.close();
