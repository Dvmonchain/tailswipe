// Screenshot one landing section by id at a given width. Usage: node e2e/manual/landing-section.mjs <id> <width> <out.png>
import { chromium } from "@playwright/test";
const [id, w, out] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: Number(w), height: 900 } });
p.on("pageerror", (e) => console.log("pageerror", e.message));
p.on("console", (m) => m.type() === "error" && console.log("console", m.text()));
await p.goto("http://localhost:3100/", { waitUntil: "networkidle" });
const el = p.locator(id.startsWith("css=") ? id.slice(4) : `#${id}`);
await el.scrollIntoViewIfNeeded();
for (let i = 0; i < 6; i++) {
  await p.mouse.wheel(0, 300);
  await p.waitForTimeout(300);
}
await el.scrollIntoViewIfNeeded();
await p.waitForTimeout(4000);
await el.screenshot({ path: out });
await b.close();
