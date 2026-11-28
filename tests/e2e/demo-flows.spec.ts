import { expect, test } from "@playwright/test";

import { ask, enterDemo, finishRep, firstThoughtAndUnlock, reply } from "./helpers";

test.beforeEach(async ({ page }) => enterDemo(page));

test("cv bullet: critic, quotes, hint ladder, own it", async ({ page }) => {
  await ask(page, { chip: "CV bullet" });
  await expect(page.getByText("Thinking task · Writing muscle")).toBeVisible();
  await firstThoughtAndUnlock(
    page,
    "Built an automated call-audit tool that took QA coverage from 10-15% of calls to every call, lifting agent scores ~30% in 2 months.",
  );
  await expect(page.getByText("Critic mode")).toBeVisible();
  await expect(page.getByText(/clarity \d\/5/i)).toBeVisible();
  const ladder = page.getByRole("group", { name: "Hint ladder" });
  await expect(ladder.getByRole("button", { name: /Reveal/ })).toBeDisabled();
  await ladder.getByRole("button", { name: /Nudge/ }).click();
  await expect(page.getByText("Independence 95")).toBeVisible();
  await finishRep(page, "A bullet is before and after with a number.");
});

test("assignment ideas: stretch cards + wild idea", async ({ page }) => {
  await ask(page, { chip: "Assignment idea" });
  await expect(page.getByText("Thinking task · Ideation muscle")).toBeVisible();
  await firstThoughtAndUnlock(page, [
    "placement chaos, deadlines across 6 whatsapp groups",
    "everyone asks AI first and thinking gets weaker",
    "gym tracker. leaning 2, I see it in literally everyone",
  ]);
  await expect(page.getByText("Stretch mode")).toBeVisible();
  const board = page.getByLabel("Your ideas, stress-tested");
  await expect(board.locator("article")).toHaveCount(3);
  await board.getByLabel("Your wild idea").fill("ban AI on campus for a week");
  await board.getByRole("button", { name: "Add" }).click();
  await expect(board.locator("article")).toHaveCount(4);
  await finishRep(page, "Pick the problem you can show evidence for.");
});

test("chromatography: socratic asks one question at a time", async ({ page }) => {
  await ask(page, { text: "explain resolution in chromatography for my bioseparation endsem" });
  await expect(page.getByText("Thinking task · Understanding muscle")).toBeVisible();
  await firstThoughtAndUnlock(
    page,
    "Resolution is how far apart two peaks are relative to their width: Rs = 2(t2 - t1)/(w1 + w2). I'd raise it with a longer column.",
  );
  await expect(page.getByText("Socratic mode")).toBeVisible();
  // Coach bubbles are the left-aligned ones; wait for the reply after ours.
  const coach = page.locator('section[aria-label="Spar"] .rounded-tl-sm');
  // The ladder re-enables once the opening turn has finished streaming.
  await expect(page.getByRole("button", { name: /Nudge/ })).toBeEnabled();
  await expect(coach).toHaveCount(1);
  await reply(page, "if the column is longer the peaks get narrower, so resolution goes up");
  await expect(coach).toHaveCount(2);
  const lastCoach = coach.last();
  await expect(lastCoach).toContainText("?");
  expect(((await lastCoach.innerText()).match(/\?/g) ?? []).length).toBe(1);
  await finishRep(page, "Resolution is gap divided by how fat the peaks are.");
});

test("bayes: hint ladder climbs in order and costs independence", async ({ page }) => {
  await ask(page, {
    text: "aptitude q: a disease affects 1% of people. a test catches 95% of cases but flags 5% of healthy people. you test positive. chance you have it?",
  });
  await expect(page.getByText("Thinking task · Problem solving muscle")).toBeVisible();
  await firstThoughtAndUnlock(
    page,
    "Take 10,000 people: 100 have it, 95 test positive. 9,900 don't, 5% = 495 false positives. 95/(95+495) ≈ 16%.",
  );
  await expect(page.getByText("Hint ladder", { exact: true })).toBeVisible();
  const ladder = page.getByRole("group", { name: "Hint ladder" });
  await expect(ladder.getByRole("button", { name: /^Hint/ })).toBeDisabled();
  await ladder.getByRole("button", { name: /Nudge/ }).click();
  await expect(page.getByText("Independence 95")).toBeVisible();
  await ladder.getByRole("button", { name: /^Hint/ }).click();
  await expect(page.getByText("Independence 80")).toBeVisible();
  await finishRep(page, "When something is rare, a positive test is mostly false alarms.");
});

test("cold email: critic, own it", async ({ page }) => {
  await ask(page, { chip: "Cold email" });
  await expect(page.getByText("Thinking task · Communication muscle")).toBeVisible();
  await firstThoughtAndUnlock(
    page,
    "Hi Arjun, I was at your PM club talk in August. I'm in placement season and building for APM roles. One question: did building things matter more than case prep for you? No worries if you're busy.",
  );
  await expect(page.getByText("Critic mode")).toBeVisible();
  await finishRep(page, "One specific ask beats please guide me.");
});

test("format table: pass-through, no gate", async ({ page }) => {
  await ask(page, { chip: "Format this table" });
  await expect(page.getByText("Mechanical · go ahead")).toBeVisible();
  await expect(page.getByRole("button", { name: "Start my rep" })).toHaveCount(0);
  await expect(page.getByRole("cell", { name: "0.5" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "71%" })).toBeVisible();
  await expect(page).toHaveURL(/\/ask$/);
});
