"use client";

import { useEffect, useState } from "react";

import { useRepository } from "@/lib/db/provider";
import type { Repository } from "@/lib/db/repository";
import type {
  Attempt,
  Comparison,
  ProfileSnapshot,
  RecallCard,
  Task,
  UnpluggedRep,
  User,
} from "@/types";

export interface UserData {
  user: User | null;
  tasks: Task[];
  attempts: Attempt[];
  comparisons: Comparison[];
  cards: RecallCard[];
  snapshots: ProfileSnapshot[];
  unplugged: UnpluggedRep[];
}

async function loadAll(repo: Repository): Promise<UserData> {
  const [user, tasks, attempts, comparisons, cards, snapshots, unplugged] = await Promise.all([
    repo.getCurrentUser(),
    repo.listTasks(),
    repo.listAttempts(),
    repo.listComparisons(),
    repo.listRecallCards(),
    repo.listProfileSnapshots(),
    repo.listUnpluggedReps(),
  ]);
  return { user, tasks, attempts, comparisons, cards, snapshots, unplugged };
}

export type UserDataState =
  | { status: "loading" }
  | { status: "error"; retry: () => void }
  | { status: "ready"; data: UserData; repo: Repository; reload: () => void };

/** Everything the gym / fitness / journal screens read, from whichever repo is active. */
export function useUserData(enabled = true): UserDataState {
  const { state, version } = useRepository();
  const [result, setResult] = useState<
    { status: "loading" } | { status: "error" } | { status: "ready"; data: UserData }
  >({ status: "loading" });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (state.status !== "ready" || !enabled) return;
    let cancelled = false;
    loadAll(state.repo)
      .then((data) => !cancelled && setResult({ status: "ready", data }))
      .catch(() => !cancelled && setResult({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, [state, version, nonce, enabled]);

  const reload = () => setNonce((n) => n + 1);
  if (state.status !== "ready" || result.status === "loading") return { status: "loading" };
  if (result.status === "error") return { status: "error", retry: reload };
  return { status: "ready", data: result.data, repo: state.repo, reload };
}
