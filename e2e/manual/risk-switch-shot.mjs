// Screenshots the Safer / High-risk switch in both states. Usage: node e2e/manual/risk-switch-shot.mjs <out-dir>
import { chromium } from "@playwright/test";
const out = process.argv[2];
const b = await chromium.launch();
for (const [w, h] of [
  [375, 812],
  [1440, 900],
]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.addInitScript(() =>
    localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ onboarded: true, rwaNoticeSeen: true })),
  );
  await p.goto("http://localhost:3100/swipe", { waitUntil: "load" });
  await p.waitForTimeout(3000);
  await p.screenshot({
    path: `${out}/risk-off-${w}.png`,
    clip: { x: 0, y: 0, width: w, height: Math.min(h, 520) },
  });
  await p.getByRole("radio", { name: /High-risk/ }).click();
  await p.waitForTimeout(4000);
  await p.screenshot({
    path: `${out}/risk-on-${w}.png`,
    clip: { x: 0, y: 0, width: w, height: Math.min(h, 520) },
  });
  await p.close();
}
await b.close();
