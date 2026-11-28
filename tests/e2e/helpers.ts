import { expect, type Page } from "@playwright/test";

/** Fresh browser → landing → "Try the demo as Tejas" → Today's gym. */
export async function enterDemo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo as Tejas" }).click();
  await expect(page.getByRole("heading", { name: "Today's gym" })).toBeVisible();
}

/** /ask → submit an ask (via chip or typed). */
export async function ask(page: Page, opts: { chip?: string; text?: string }) {
  await page.goto("/ask");
  if (opts.chip) {
    await page.getByRole("button", { name: opts.chip, exact: true }).click();
  } else {
    await page.getByLabel("What were you about to ask AI?").fill(opts.text ?? "");
    await page.getByRole("button", { name: "Go" }).click();
  }
}

/** First thought: write the attempt, check the rep, unlock, land on spar. */
export async function firstThoughtAndUnlock(page: Page, attempt: string | string[]) {
  // In E2E_LLM=fake runs, prove the reply came from the (fake) model, not the mock fallback.
  if (process.env.E2E_LLM === "fake") await expect(page.getByText(/\(fake LLM\)/)).toBeVisible();
  await page.getByRole("button", { name: "Start my rep" }).click();
  await expect(page).toHaveURL(/\/think$/);
  if (Array.isArray(attempt)) {
    for (const [i, idea] of attempt.entries()) await page.getByLabel(`Idea ${i + 1}`).fill(idea);
  } else {
    await page.getByLabel("Your first attempt").fill(attempt);
  }
  await page.getByRole("button", { name: "Check my rep" }).click();
  const unlock = page.getByRole("button", { name: "Unlock AI", exact: true });
  await expect(unlock).toBeEnabled();
  await unlock.click();
  await expect(page).toHaveURL(/\/spar$/);
}

/** Spar → done → compare → own it → home with a "Rep done" toast. */
export async function finishRep(page: Page, takeaway: string) {
  await page.getByRole("button", { name: /done sparring/ }).click();
  await expect(page).toHaveURL(/\/compare$/);
  await expect(page.getByRole("heading", { name: "What was yours?" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Only you" })).toBeVisible();
  await page.getByLabel(/one-line takeaway/).fill(takeaway);
  await page.getByRole("button", { name: "Own it, rep done" }).click();
  await expect(page.getByText("Rep done 💪")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
}

export async function reply(page: Page, text: string) {
  const box = page.getByLabel("Reply to your sparring partner");
  await box.fill(text);
  await box.press("Enter");
}
