import type { Repository, TaskDetail } from "@/lib/db/repository";
import { newCardState } from "@/lib/recall/fsrs";
import { recordRep } from "@/lib/reps/profile-update";
import { repScores, retentionScore } from "@/lib/scoring";
import type { Comparison, ScaffoldingLevel } from "@/types";

export interface CompleteRepResult {
  scaffolding: ScaffoldingLevel | null;
  scaffoldingChanged: boolean;
}

/** Clear draft text on a finished task for signed-in users without "keep full text". Demo data stays. */
export async function scrubIfPrivate(repo: Repository, taskId: string): Promise<void> {
  if (repo.mode !== "supabase") return;
  const user = await repo.getCurrentUser();
  if (user && !user.keep_full_text) await repo.scrubTaskText(taskId);
}

/** Short version of the ask for a card front. */
function shortAsk(ask: string): string {
  const s = ask.replace(/\s+/g, " ").trim();
  return s.length > 90 ? `${s.slice(0, 87)}…` : s;
}

/**
 * "Own it": save the final + takeaway + ownership, turn the takeaway into a recall card,
 * and mark the task done.
 */
export async function completeRep(
  repo: Repository,
  detail: TaskDetail,
  comparison: Comparison,
  input: { finalText: string; takeaway: string; ownership: number },
): Promise<CompleteRepResult> {
  const { task } = detail;
  await repo.saveComparison({
    ...comparison,
    final_text: input.finalText,
    takeaway: input.takeaway,
    ownership: input.ownership,
  });
  await repo.createRecallCard({
    task_id: task.id,
    front: `Your takeaway from: “${shortAsk(task.raw_ask)}”`,
    back: input.takeaway,
    fsrs_state: newCardState(),
  });
  await repo.updateTask(task.id, { status: "done" });

  // Feed the rep into the profile (EMA) and let the scaffolding level follow.
  const cards = await repo.listRecallCards();
  const scores = repScores({
    skipped: false,
    rungs: detail.sparTurns.map((t) => t.hint_rung),
    firstDepth: detail.attempts[0]?.depth_score ?? null,
    confidence: detail.attempts[0]?.confidence ?? null,
    originality: comparison.originality,
    finalStrong: comparison.final_strong,
    pushedBack: comparison.pushed_back,
    retention: retentionScore(
      cards.map((c) => c.fsrs_state),
      new Date(),
    ),
  });
  const update = await recordRep(repo, scores);

  // Privacy: real users keep scores, not drafts, unless they opted in to full text.
  await scrubIfPrivate(repo, task.id);
  return { scaffolding: update.scaffolding, scaffoldingChanged: update.scaffoldingChanged };
}
