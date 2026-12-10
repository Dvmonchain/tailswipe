// Records the demo video's screen scenes from the live site, one video file per scene, each paced
// to its narration (durations.json from the Kokoro voiceover). Output: <out>/<scene>.webm and
// <out>/timeline.json (where each scene's action starts in its file).
//
//   node e2e/manual/demo-record.mjs <video-dir> [only-scene-id]
//
// EDGE_IP: this ISP can't reach Vercel's default edge; map the host to a working one.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const out = process.argv[2];
const only = process.argv[3];
const BASE = process.env.BASE_URL ?? "https://tailswipe.vercel.app";
const EDGE = process.env.EDGE_IP ?? "66.33.60.193";
const dur = JSON.parse(fs.readFileSync(path.join(out, "durations.json"), "utf8"));
const PAD = 1.4; // seconds of picture after the narration ends

const browser = await chromium.launch({
  args: [`--host-resolver-rules=MAP tailswipe.vercel.app ${EDGE}`],
});

const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  // Video size = viewport (Playwright pads, not scales, a larger size); dsf 2 keeps text crisp.
  recordVideo: { dir: out, size: { width: 390, height: 844 } },
};
const DESKTOP = {
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  recordVideo: { dir: out, size: { width: 1440, height: 900 } },
};
const settings = (o = {}) => ({
  onboarded: true,
  currency: "NGN",
  currencyChosen: false,
  rwaNoticeSeen: true,
  showApi: false,
  ...o,
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const timeline = fs.existsSync(path.join(out, "timeline.json"))
  ? JSON.parse(fs.readFileSync(path.join(out, "timeline.json"), "utf8"))
  : {};

/** Runs one scene: `prepare` loads the page (trimmed off), `act` fills the narration time. */
async function scene(id, kind, s, prepare, act) {
  if (only && only !== id) return;
  const total = (dur[id] + PAD) * 1000;
  const ctx = await browser.newContext({ ...(kind === "phone" ? PHONE : DESKTOP), colorScheme: "dark" });
  await ctx.addInitScript((v) => {
    localStorage.setItem("tailswipe:settings:v1", JSON.stringify(v));
    localStorage.setItem("theme", "dark");
  }, s);
  const t0 = Date.now();
  const page = await ctx.newPage();
  await prepare(page);
  await sleep(600); // let images settle
  const start = (Date.now() - t0) / 1000;
  const end = Date.now() + total;
  await act(page, end);
  const left = end - Date.now();
  if (left > 0) await sleep(left);
  const video = page.video();
  await ctx.close();
  const file = path.join(out, `${id}.webm`);
  fs.renameSync(await video.path(), file);
  timeline[id] = { file: `${id}.webm`, start, length: total / 1000 };
  fs.writeFileSync(path.join(out, "timeline.json"), JSON.stringify(timeline, null, 1));
  console.log(id, `start ${start.toFixed(1)}s, ${(total / 1000).toFixed(1)}s`);
}

const topCard = (p) => p.locator("section[aria-label$='tokens']").getByRole("heading", { level: 2 });
const smoothScroll = async (p, px, ms) => {
  const steps = Math.max(1, Math.round(ms / 50));
  for (let i = 0; i < steps; i++) {
    await p.mouse.wheel(0, px / steps);
    await sleep(50);
  }
};

// 1. Landing (desktop)
await scene(
  "s01_landing",
  "desktop",
  settings({ onboarded: false }),
  async (p) => {
    await p.goto(`${BASE}/`);
    await p.getByRole("heading", { level: 1 }).waitFor();
  },
  async (p) => {
    await p.mouse.move(720, 450);
    await sleep(3500);
    await smoothScroll(p, 700, 5000);
  },
);

// 2. First visit: intro, then the meme deck (phone)
await scene(
  "s02_deck",
  "phone",
  settings({ onboarded: false }),
  async (p) => {
    await p.goto(`${BASE}/swipe`);
    await p.getByRole("dialog", { name: "Swipe the long tail" }).waitFor();
  },
  async (p) => {
    await sleep(3000);
    await p.getByRole("button", { name: "Skip" }).click();
    await topCard(p).first().waitFor();
  },
);

// 3. Skip one, then the details sheet (phone)
await scene(
  "s03_details",
  "phone",
  settings(),
  async (p) => {
    await p.goto(`${BASE}/swipe`);
    await topCard(p).first().waitFor();
  },
  async (p) => {
    await sleep(1500);
    await p.getByRole("button", { name: /^Skip/ }).click();
    await sleep(1800);
    await p.keyboard.press("ArrowUp");
    const details = p.getByRole("dialog", { name: "Token details" });
    await details.waitFor();
    await sleep(1500);
    const box = await details.boundingBox();
    if (box) await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await smoothScroll(p, 900, 6000);
  },
);

// 4. Stocks: the deck, then the Tesla xStock page (phone)
await scene(
  "s04_stocks",
  "phone",
  settings(),
  async (p) => {
    await p.goto(`${BASE}/swipe?class=stock`);
    await topCard(p).first().waitFor({ timeout: 60_000 });
  },
  async (p) => {
    await sleep(3500);
    await p.goto(`${BASE}/asset/tesla-xstock`);
    await p.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 30_000 });
    await sleep(2500);
    await p.mouse.move(195, 500);
    await smoothScroll(p, 700, 4000);
  },
);

// 5. Swipe right: the buy sheet with a live quote (phone, no wallet connected)
await scene(
  "s05_buysheet",
  "phone",
  settings(),
  async (p) => {
    await p.goto(`${BASE}/swipe?class=stock`);
    await topCard(p).first().waitFor({ timeout: 60_000 });
  },
  async (p) => {
    await sleep(2000);
    await p.keyboard.press("ArrowRight");
    await sleep(1200);
  },
);

// 7. Show the API (phone)
await scene(
  "s07_api",
  "phone",
  settings({ showApi: true }),
  async (p) => {
    await p.goto(`${BASE}/swipe`);
    await topCard(p).first().waitFor();
  },
  async () => {},
);

// 8. Analyst: market strip, Stocks, Green only, sort by 24h volume (desktop)
await scene(
  "s08_analyst",
  "desktop",
  settings(),
  async (p) => {
    await p.goto(`${BASE}/analyst`);
    await p.getByText(/of \d+ assets/).waitFor({ timeout: 60_000 });
  },
  async (p) => {
    await sleep(4000);
    await p
      .getByRole("button", { name: "Stocks", exact: true })
      .first()
      .click()
      .catch(() => {});
    await sleep(2500);
    await p
      .getByRole("combobox", { name: /level/i })
      .first()
      .selectOption("green")
      .catch(() => {});
    await sleep(2500);
    // Already sorted by 24h volume (highest first): point at the column, don't flip it.
    const vol = await p
      .getByRole("columnheader", { name: /24h vol/i })
      .first()
      .boundingBox();
    if (vol) await p.mouse.move(vol.x + vol.width / 2, vol.y + vol.height / 2, { steps: 20 });
  },
);

// 9. Compare two stocks (desktop)
await scene(
  "s09_compare",
  "desktop",
  settings(),
  async (p) => {
    await p.goto(`${BASE}/analyst?class=stock&level=green`);
    await p.getByRole("table").waitFor({ timeout: 60_000 });
  },
  async (p) => {
    const adds = p.getByRole("table").getByRole("button", { name: /^Add .* to compare$/ });
    await adds.nth(0).click();
    await sleep(500);
    await adds.nth(1).click();
    await sleep(600);
    await p
      .getByRole("region", { name: "Compare tray" })
      .getByRole("link", { name: /^Compare/ })
      .click();
    await p.getByRole("list", { name: "Legend" }).waitFor({ timeout: 30_000 });
    await sleep(500);
    for (let x = 300; x <= 1100; x += 20) {
      await p.mouse.move(x, 420);
      await sleep(40);
    }
  },
);

// 10. Category heatmap (desktop)
await scene(
  "s10_heatmap",
  "desktop",
  settings(),
  async (p) => {
    await p.goto(`${BASE}/analyst`);
    const section = p.getByRole("region", { name: "Category heatmap" });
    await section.getByRole("link").first().waitFor({ timeout: 60_000 });
    await section.evaluate((el) => el.scrollIntoView({ block: "center" }));
  },
  async (p) => {
    const cells = p.getByRole("region", { name: "Category heatmap" }).getByRole("link");
    const n = Math.min(await cells.count(), 6);
    for (let i = 0; i < n; i++) {
      const b = await cells.nth(i).boundingBox();
      if (b) await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
      await sleep(700);
    }
  },
);

await browser.close();
