// Screenshots of the Analyst meme + stock tabs at phone and desktop size (dev server on :3100).
import { chromium } from "@playwright/test";
const out = process.argv[2] ?? "docs/qa/analyst";
const b = await chromium.launch();
for (const [w, h] of [
  [375, 812],
  [1440, 900],
]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  for (const cls of ["meme", "stock"]) {
    await p.goto(`http://localhost:3100/analyst?class=${cls}`);
    await p.getByText(/of \d+ assets/).waitFor({ timeout: 60000 });
    await p.waitForTimeout(800);
    await p.screenshot({ path: `${out}/${cls}-${w}.png` });
    const body = await p.locator("body").innerText();
    console.log(
      w,
      cls,
      "notOnSolana:",
      /Not on Solana/.test(body),
      "dash cells:",
      (body.match(/^—$/gm) ?? []).length,
    );
  }
  await p.close();
}
await b.close();
