// Watches the rotating search placeholder through every example at several widths and reports
// any line wider than the field. Usage: node e2e/manual/placeholder-fit.mjs <out-dir>
import { chromium } from "@playwright/test";
const out = process.argv[2];
const b = await chromium.launch();
for (const w of [320, 375, 1024, 1280, 1440, 1920]) {
  const p = await b.newPage({ viewport: { width: w, height: 800 } });
  await p.addInitScript(() =>
    localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ onboarded: true, rwaNoticeSeen: true })),
  );
  await p.goto("http://localhost:3100/swipe", { waitUntil: "load" });
  await p.waitForTimeout(2000);
  const ph = p.locator("[data-testid=search-placeholder]:visible").first();
  for (let i = 0; i < 5 && !(await ph.isVisible()); i++) {
    if (w < 1024)
      await p
        .getByRole("button", { name: "Search tokens" })
        .click()
        .catch(() => {});
    await p.waitForTimeout(800);
  }
  const seen = new Map();
  for (let t = 0; t < 30; t++) {
    const m = await ph.evaluate((e) => ({
      text: e.textContent,
      over: e.scrollWidth - e.clientWidth,
      h: e.scrollHeight - e.clientHeight,
    }));
    if (!seen.has(m.text)) {
      seen.set(m.text, m);
      await p.screenshot({
        path: `${out}/ph-${w}-${seen.size}.png`,
        clip: { x: 0, y: 0, width: w, height: 90 },
      });
    }
    await p.waitForTimeout(500);
  }
  for (const m of seen.values())
    console.log(w, m.over > 0 || m.h > 0 ? "CLIPPED" : "fits", JSON.stringify(m.text));
  await p.close();
}
await b.close();
