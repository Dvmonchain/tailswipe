// Screenshots of /analyst at 1440 and 375. Usage: node e2e/manual/analyst-shot.mjs <out-prefix> [query]
import { chromium } from "@playwright/test";
const out = process.argv[2];
const qs = process.argv[3] ?? "";
const b = await chromium.launch();
for (const [name, w, h] of [
  ["desktop", 1440, 1000],
  ["mobile", 375, 812],
]) {
  const p = await b.newPage({
    viewport: { width: w, height: h },
    deviceScaleFactor: name === "mobile" ? 2 : 1,
  });
  await p.addInitScript(() =>
    localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ onboarded: true, rwaNoticeSeen: true })),
  );
  p.on("pageerror", (e) => console.log(name, "pageerror", e.message));
  p.on("console", (m) => m.type() === "error" && console.log(name, "console", m.text().slice(0, 160)));
  await p.goto(`http://localhost:3100/analyst${qs}`, { waitUntil: "networkidle" });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${out}-${name}.png` });
  await p.close();
}
await b.close();
console.log("ok");
