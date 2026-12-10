import { expect, test } from "@playwright/test";
import { FEED, mockApi } from "./helpers";

test("a one-word name too long for the card shrinks instead of breaking mid-word", async ({ page }) => {
  const long = { ...FEED.cards[0]!, name: "TwoStrangersss" };
  await mockApi(page, { cards: [long, ...FEED.cards.slice(1)] });
  await page.goto("/swipe");
  const h = page.getByRole("heading", { name: "TwoStrangersss", exact: true });
  await expect(h).toBeVisible();
  await expect
    .poll(() =>
      h.evaluate((e) => {
        const el = e as HTMLElement;
        el.style.overflowWrap = "normal";
        const fits = el.scrollWidth <= el.clientWidth + 1;
        el.style.overflowWrap = "";
        return fits;
      }),
    )
    .toBe(true);
});
