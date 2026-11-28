import { expect, test } from "@playwright/test";

import { ask, enterDemo, firstThoughtAndUnlock } from "./helpers";

/**
 * Screenshots of every key screen at 1280px and 375px, for the README and the layout sweep.
 *   SCREENSHOTS=1 pnpm test:e2e screenshots
 */
test.skip(!process.env.SCREENSHOTS, "set SCREENSHOTS=1 to capture");

for (const [label, size] of [
  ["desktop", { width: 1280, height: 860 }],
  ["mobile", { width: 375, height: 812 }],
] as const) {
  test(`screens @ ${label}`, async ({ page }) => {
    await page.setViewportSize(size);
    const shot = (name: string) =>
      page.screenshot({ path: `docs/screenshots/${label}-${name}.png`, fullPage: false });

    await page.goto("/");
    await expect(page.getByRole("button", { name: "Try the demo as Tejas" })).toBeVisible();
    await shot("01-landing");

    await enterDemo(page);
    await shot("02-gym");

    await ask(page, { chip: "CV bullet" });
    await expect(page.getByText("Thinking task · Writing muscle")).toBeVisible();
    await shot("03-ask-classified");

    await firstThoughtAndUnlock(
      page,
      "Built a call audit tool during my summer internship that helped managers review customer calls more efficiently, cutting manual review from 15% to 100% of calls.",
    );
    await expect(page.getByText(/clarity \d\/5/i)).toBeVisible();
    await shot("04-spar-critic");

    await page.getByRole("button", { name: /done sparring/ }).click();
    await expect(page.getByRole("region", { name: "Only you" })).toBeVisible();
    await shot("05-compare");

    await page.goto("/fitness");
    await expect(page.getByRole("heading", { name: "Thinking fitness" })).toBeVisible();
    await shot("06-fitness");

    await page.goto("/journal");
    await expect(page.getByRole("heading", { name: "Journal" })).toBeVisible();
    await shot("07-journal");

    await page.goto("/unplugged");
    await expect(page.getByRole("button", { name: "Start 5 minutes" })).toBeVisible();
    await shot("08-unplugged");

    await page.goto("/recall");
    await expect(page.getByRole("button", { name: /Show answer/ })).toBeVisible();
    await shot("09-recall");

    // No horizontal scroll anywhere we looked.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
}
