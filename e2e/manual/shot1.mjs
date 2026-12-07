// node e2e/manual/shot1.mjs <url> <out.png> [width] [height]
import { chromium } from "@playwright/test";
const [url, out, w = "1200", h = "700"] = process.argv.slice(2);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: +w, height: +h } });
await p.goto(url);
await p.waitForTimeout(Number(process.env.WAIT ?? 2500));
await p.screenshot({ path: out });
await b.close();
