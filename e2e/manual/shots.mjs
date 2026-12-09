// Screenshot helper: node e2e/manual/shots.mjs <outPrefix> [base]
import { chromium, devices } from "@playwright/test";
const out = process.argv[2];
const base = process.argv[3] ?? "http://localhost:3100";
const pages = (process.env.PAGES ?? "/,/swipe").split(",");
const b = await chromium.launch();
for (const [name, opts] of [
  ["m", { ...devices["iPhone 14 Pro"] }],
  ["d", { viewport: { width: 1440, height: 900 } }],
]) {
  const ctx = await b.newContext({ ...opts, colorScheme: "dark", timezoneId: "Africa/Lagos" });
  await ctx.addInitScript({
    content: "localStorage.setItem('tailswipe:settings:v1', JSON.stringify({onboarded:true}))",
  });
  const p = await ctx.newPage();
  for (const path of pages) {
    await p.goto(base + path);
    await p.waitForTimeout(Number(process.env.WAIT ?? 4500));
    const slug =
      path === "/"
        ? "home"
        : path
            .replace(/[^a-z0-9]+/gi, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 30);
    await p.screenshot({ path: `${out}-${slug}-${name}.png`, fullPage: process.env.FULL === "1" });
  }
  await ctx.close();
}
await b.close();
