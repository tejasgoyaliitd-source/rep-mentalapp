"use client";

import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MUSCLE_COPY } from "@/lib/config/muscles";
import { useRepository } from "@/lib/db/provider";
import type { Muscle, TableName } from "@/types";

interface Snapshot {
  counts: Record<TableName, number>;
  dueNow: number;
  lastWeekByMuscle: Partial<Record<Muscle, number>>;
}

const REASON_COPY = {
  "no-supabase-env": "Supabase env vars are missing",
  "user-chose-demo": "You chose “Try the demo”",
  "signed-out": "Supabase is configured but nobody is signed in",
  "supabase-error": "Supabase errored while checking the session",
  "signed-in": "Signed in to Supabase",
} as const;

export function DataCounts() {
  const { state, tryDemo, leaveDemo, resetDemo, version } = useRepository();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (state.status !== "ready") return;
    const { repo } = state;
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    Promise.all([
      repo.countRows(),
      repo.listRecallCards({ dueBefore: new Date().toISOString() }),
      repo.listTasks({ since: weekAgo }),
    ])
      .then(([counts, due, recent]) => {
        const lastWeekByMuscle: Partial<Record<Muscle, number>> = {};
        for (const t of recent) {
          if (t.muscle) lastWeekByMuscle[t.muscle] = (lastWeekByMuscle[t.muscle] ?? 0) + 1;
        }
        setSnapshot({ counts, dueNow: due.length, lastWeekByMuscle });
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, [state, version]);

  if (state.status === "loading") {
    return <p className="mt-10 text-sm text-muted-foreground">Picking a repository…</p>;
  }

  return (
    <div className="mt-10 grid gap-5 lg:grid-cols-2">
      <Card className="shadow-card ring-border [--card-spacing:--spacing(6)]">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 font-semibold">
            Active repo <Badge>{state.mode}</Badge>
          </CardTitle>
          <p className="text-sm text-muted-foreground">{REASON_COPY[state.reason]}</p>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {state.mode === "demo" ? (
            <>
              <Button variant="outline" onClick={resetDemo}>
                Reset demo data
              </Button>
              {state.reason === "user-chose-demo" ? (
                <Button variant="ghost" onClick={leaveDemo}>
                  Leave demo
                </Button>
              ) : null}
            </>
          ) : (
            <Button onClick={tryDemo}>Try the demo</Button>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-card ring-border [--card-spacing:--spacing(6)]">
        <CardHeader>
          <CardTitle className="font-semibold">Quick checks</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            Recall cards due now:{" "}
            <strong className="tabular-nums">{snapshot?.dueNow ?? "…"}</strong>
          </p>
          <p className="text-muted-foreground">Thinking tasks in the last 7 days:</p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1">
            {(Object.keys(MUSCLE_COPY) as Muscle[]).map((m) => (
              <li key={m} className="flex justify-between">
                <span>{MUSCLE_COPY[m].name}</span>
                <span className="tabular-nums">{snapshot?.lastWeekByMuscle[m] ?? 0}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card className="shadow-card ring-border [--card-spacing:--spacing(6)] lg:col-span-2">
        <CardHeader>
          <CardTitle className="font-semibold">Rows per table</CardTitle>
        </CardHeader>
        <CardContent>
          {error ? (
            <p className="text-sm text-destructive">{error}</p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {snapshot
                  ? Object.entries(snapshot.counts).map(([table, n]) => (
                      <tr key={table} className="border-b last:border-0">
                        <td className="py-2 font-mono">{table}</td>
                        <td className="py-2 text-right tabular-nums">{n}</td>
                      </tr>
                    ))
                  : null}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
