// Opens the live site's main pages in Chromium and WebKit (phone + desktop) and reports browser
// errors and Next's error screen. EDGE_IP maps the host (this ISP can't reach Vercel's default edge).
import { chromium, webkit, devices } from "@playwright/test";
const BASE = process.env.BASE_URL ?? "https://tailswipe.vercel.app";
const EDGE = process.env.EDGE_IP ?? "66.33.60.193";
const pages = ["/", "/swipe", "/swipe?class=stock", "/analyst", "/asset/tesla-xstock", "/saved", "/snipes"];
const host = new URL(BASE).host;
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
  const browser = await type.launch(
    name === "chromium" ? { args: [`--host-resolver-rules=MAP ${host} ${EDGE}`] } : {},
  );
  for (const [label, opts] of [["phone", devices["iPhone 14"]], ["desktop", { viewport: { width: 1440, height: 900 } }]]) {
    if (name === "chromium" && label === "phone") Object.assign(opts, { defaultBrowserType: undefined });
    const ctx = await browser.newContext({ ...opts });
    for (const p of pages) {
      const page = await ctx.newPage();
      const errs = [];
      page.on("pageerror", (e) => errs.push(`pageerror: ${e.message.slice(0, 200)}`));
      page.on("console", (m) => m.type() === "error" && errs.push(`console: ${m.text().slice(0, 200)}`));
      try {
        await page.goto(BASE + p, { waitUntil: "load", timeout: 45_000 });
        await page.waitForTimeout(6000);
        const crashed = await page.getByText(/couldn.t load|Application error|Something went wrong/i).count();
        console.log(`${name} ${label} ${p}: ${crashed ? "ERROR SCREEN" : "ok"}${errs.length ? " | " + [...new Set(errs)].slice(0, 4).join(" || ") : ""}`);
      } catch (e) {
        console.log(`${name} ${label} ${p}: NAV FAIL ${e.message.split("\n")[0]}`);
      }
      await page.close();
    }
    await ctx.close();
  }
  await browser.close();
}
