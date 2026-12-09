import { chromium, webkit } from "@playwright/test";
for (const [name, launch] of [
  ["chrome", () => chromium.launch({ channel: "chrome" })],
  ["webkit (Safari)", () => webkit.launch()],
]) {
  let b;
  try {
    b = await launch();
  } catch {
    console.log(name, "not installed");
    continue;
  }
  const p = await b.newPage();
  await p.goto("http://localhost:3100/", { waitUntil: "networkidle" });
  const state = await p
    .evaluate(async () => {
      const a = new Audio("/voice/talia-1.m4a");
      a.muted = true;
      await a.play();
      await new Promise((r) => setTimeout(r, 1200));
      return { time: a.currentTime.toFixed(2), duration: a.duration.toFixed(2) };
    })
    .catch((e) => String(e));
  console.log(name, JSON.stringify(state));
  await b.close();
}
