// Screenshot /asset/[id]. Usage: node e2e/manual/asset-shot.mjs <out-prefix> [id]
import { chromium } from "@playwright/test";
const out = process.argv[2];
const id = process.argv[3] ?? "tesla-xstock";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
await p.addInitScript(() =>
  localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ onboarded: true })),
);
p.on("pageerror", (e) => console.log("pageerror", e.message));
p.on("console", (m) => m.type() === "error" && console.log("console", m.text().slice(0, 200)));
await p.goto(`http://localhost:3100/asset/${id}`, { waitUntil: "networkidle" });
await p.waitForTimeout(2500);
await p.screenshot({ path: `${out}-asset.png`, fullPage: true });
await b.close();
console.log("ok");
