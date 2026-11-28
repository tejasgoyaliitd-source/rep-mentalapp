"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";

import {
  enterDemoMode,
  hasChosenDemo,
  exitDemoMode,
  getDemoRepository,
  type ModeReason,
  resolveRepository,
} from "@/lib/db/mode";
import type { DataMode, Repository } from "@/lib/db/repository";

type RepositoryState =
  | { status: "loading" }
  | {
      status: "ready";
      repo: Repository;
      mode: DataMode;
      reason: ModeReason;
      /** Picked the demo or signed in: past the landing page. */
      entered: boolean;
    };

interface RepositoryContextValue {
  state: RepositoryState;
  /** "Try the demo": switch to the seeded tejas account. */
  tryDemo: () => void;
  /** Leave demo mode and go back to Supabase (if configured + signed in). */
  leaveDemo: () => void;
  /** Wipe local demo changes and reseed. */
  resetDemo: () => void;
  /** Re-pick the repo (e.g. right after a magic-link sign-in or sign-out). */
  refresh: () => void;
  /** Bumps whenever data is reset or the mode changes, so screens can refetch. */
  version: number;
}

const RepositoryContext = createContext<RepositoryContextValue | null>(null);

export function RepositoryProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RepositoryState>({ status: "loading" });
  const [version, setVersion] = useState(0);

  const resolve = useCallback(() => {
    void resolveRepository().then(({ repo, reason }) => {
      setState({
        status: "ready",
        repo,
        mode: repo.mode,
        reason,
        entered: reason === "signed-in" || hasChosenDemo(),
      });
      setVersion((v) => v + 1);
    });
  }, []);

  useEffect(resolve, [resolve]);

  const tryDemo = useCallback(() => {
    enterDemoMode();
    resolve();
  }, [resolve]);

  const leaveDemo = useCallback(() => {
    exitDemoMode();
    resolve();
  }, [resolve]);

  const resetDemo = useCallback(() => {
    void getDemoRepository()
      .reset()
      .then(() => setVersion((v) => v + 1));
  }, []);

  return (
    <RepositoryContext.Provider
      value={{ state, tryDemo, leaveDemo, resetDemo, refresh: resolve, version }}
    >
      {children}
    </RepositoryContext.Provider>
  );
}

export function useRepository(): RepositoryContextValue {
  const ctx = useContext(RepositoryContext);
  if (!ctx) throw new Error("useRepository must be used inside <RepositoryProvider>");
  return ctx;
}
