// Footer bottom bar: screenshot + overflow check per width. Usage: node e2e/manual/footer-check.mjs <outDir> <w1,w2,...>
import { chromium } from "@playwright/test";
const [out, widths] = process.argv.slice(2);
const b = await chromium.launch();
for (const w of widths.split(",").map(Number)) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } });
  await p.goto("http://localhost:3100/", { waitUntil: "networkidle" });
  const brand = p.getByText("Built in Lagos. Made for the world, on Solana.");
  await brand.scrollIntoViewIfNeeded();
  await p.waitForTimeout(1500);
  const bar = brand.locator("xpath=ancestor::div[contains(@class,'absolute')][1]");
  const r = await bar.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const footer = el.closest("footer").getBoundingClientRect();
    const kids = [...el.querySelectorAll("p,a")].map((k) => k.getBoundingClientRect());
    return {
      inFooter: box.top >= footer.top && box.bottom <= footer.bottom + 0.5,
      overflowX: kids.some((k) => k.right > window.innerWidth + 0.5 || k.left < -0.5),
      docOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  console.log(w, JSON.stringify(r));
  await bar.screenshot({ path: `${out}/footer-${w}.png` });
  await p.close();
}
await b.close();
