import { expect, test } from "@playwright/test";

import { enterDemo } from "./helpers";

test.beforeEach(async ({ page }) => enterDemo(page));

test("unplugged rep: timer, paste blocked, separate judge", async ({ page }) => {
  await page.goto("/unplugged");
  await page.getByRole("button", { name: "Start 5 minutes" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  const box = page.getByLabel("Your answer");
  await page.evaluate(() => {
    const el = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Your answer"]');
    const dt = new DataTransfer();
    dt.setData("text/plain", "pasted from somewhere");
    el?.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }),
    );
  });
  await expect(page.getByText(/Paste is off for this one/)).toBeVisible();
  await expect(box).toHaveValue("");
  await box.fill(
    "I'd explain it with a 1,000 rupee example: at 10% you earn 100 in year one, then 110 the next because interest earns interest too. After 7 years it roughly doubles.",
  );
  await page.getByRole("button", { name: "I'm done" }).click();
  await expect(page.getByText("Done for this week")).toBeVisible();
  await expect(page.getByText("Clarity", { exact: true })).toBeVisible();
});

test("recall: flip a due card and rate it", async ({ page }) => {
  await page.goto("/recall");
  await expect(page.getByText("2 left")).toBeVisible();
  await page.getByRole("button", { name: /Show answer/ }).click();
  await page
    .getByRole("group", { name: "How well did you remember?" })
    .getByRole("button", { name: /Good/ })
    .click();
  await expect(page.getByText("1 left")).toBeVisible();
});
