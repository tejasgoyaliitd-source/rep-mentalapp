import type { Repository } from "@/lib/db/repository";
import {
  applyRep,
  driftIndex,
  localDay,
  type Profile,
  type RepScores,
  scaffoldingFor,
} from "@/lib/scoring";
import type { ProfileSnapshot, ScaffoldingLevel } from "@/types";

export interface ProfileUpdate {
  profile: Profile;
  drift: number;
  scaffolding: ScaffoldingLevel;
  scaffoldingChanged: boolean;
}

/**
 * Feed one rep's scores into the profile: EMA from the latest snapshot, recompute drift
 * from the autonomy history, upsert today's snapshot, and move the scaffolding level
 * (which the spar agent reads) if the new average crossed a threshold.
 */
export async function recordRep(
  repo: Repository,
  scores: RepScores,
  now = new Date(),
): Promise<ProfileUpdate> {
  const [snapshots, user] = await Promise.all([repo.listProfileSnapshots(), repo.getCurrentUser()]);
  const prev: ProfileSnapshot | undefined = snapshots.at(-1);
  const profile = applyRep(prev ?? null, scores);
  const today = localDay(now);

  const series = snapshots
    .filter((s) => s.date !== today)
    .map((s) => ({ date: s.date, value: s.autonomy }))
    .concat({ date: today, value: profile.autonomy });
  const drift = driftIndex(series, now);

  await repo.saveProfileSnapshot({ date: today, ...profile, drift });

  const scaffolding = scaffoldingFor(profile);
  const scaffoldingChanged = Boolean(user && user.scaffolding_level !== scaffolding);
  if (scaffoldingChanged) await repo.updateUser({ scaffolding_level: scaffolding });
  return { profile, drift, scaffolding, scaffoldingChanged };
}
