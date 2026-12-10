// Opens /token/<mint> for RWAs and BONK in a real browser and reports where each lands.
import { chromium } from "@playwright/test";
const mints = {
  TSLAx: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB",
  SPY: "SPYBo66VJPFjh1pXMb9Le53kDYWTK1zzYVDeVRWtsbi",
  USO: "USNv3NkKA27Dh4nsHJDPhW4VoEcTQmjoZyJt2dqdwFu",
  XAUT0: "AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P",
  BONK: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
};
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.addInitScript(() =>
  localStorage.setItem("tailswipe:settings:v1", JSON.stringify({ onboarded: true })),
);
for (const [sym, m] of Object.entries(mints)) {
  for (const suffix of ["", "?pool=brokenpool"]) {
    await p.goto(`http://localhost:3100/token/${m}${suffix}`);
    await p.waitForLoadState("networkidle");
    const h1 = await p
      .locator("h1")
      .first()
      .textContent()
      .catch(() => null);
    const badge = await p
      .getByText(/QUALITY|High risk|Safer|Caution/)
      .first()
      .textContent()
      .catch(() => null);
    console.log(
      sym.padEnd(6),
      suffix.padEnd(17),
      new URL(p.url()).pathname.slice(0, 60),
      "|",
      h1,
      "|",
      badge,
    );
  }
}
await b.close();
