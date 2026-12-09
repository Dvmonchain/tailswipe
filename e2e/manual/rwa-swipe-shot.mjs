// Screenshots of the Swipe screen on a tokenized-asset tab. Usage: node e2e/manual/rwa-swipe-shot.mjs <out-prefix> [tab]
import { chromium } from "@playwright/test";
const out = process.argv[2];
const tab = process.argv[3] ?? "Stocks";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await p.addInitScript(
  (seen) =>
    localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ onboarded: true, rwaNoticeSeen: seen })),
  process.env.NOTICE_SEEN === "1",
);
p.on("pageerror", (e) => console.log("pageerror", e.message));
await p.goto("http://localhost:3100/swipe", { waitUntil: "networkidle" });
await p.getByRole("button", { name: tab, exact: true }).click();
await p.waitForTimeout(4000);
await p.screenshot({ path: `${out}-mobile.png` });
await p.setViewportSize({ width: 1280, height: 860 });
await p.waitForTimeout(1500);
await p.screenshot({ path: `${out}-desktop.png` });
await b.close();
console.log("ok");
