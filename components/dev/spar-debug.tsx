"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRepository } from "@/lib/db/provider";
import type { Task } from "@/types";

const HEADLINE = [
  { label: "CV bullet (critic)", starts: "write a strong cv bullet" },
  { label: "Assignment ideas (stretch)", starts: "help me pick a problem for my APM" },
  { label: "Chromatography (socratic)", starts: "explain resolution in chromatography" },
  { label: "Bayes (hint ladder)", starts: "aptitude q: a disease" },
];

interface Tally {
  aiTurns: number;
  clean: number;
  regenerated: number;
  sanitized: number;
  kinds: Record<string, number>;
}

/** Dev-only: jump into the seeded spar reps, and see how often the guardrail fired. */
export function SparDebug() {
  const { state, version } = useRepository();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [tally, setTally] = useState<Tally | null>(null);

  useEffect(() => {
    if (state.status !== "ready") return;
    const { repo } = state;
    let cancelled = false;
    void (async () => {
      const all = await repo.listTasks();
      const details = await Promise.all(all.map((t) => repo.getTaskDetail(t.id)));
      const t: Tally = { aiTurns: 0, clean: 0, regenerated: 0, sanitized: 0, kinds: {} };
      for (const d of details) {
        for (const turn of d?.sparTurns ?? []) {
          if (turn.role !== "ai" || !turn.guard) continue;
          t.aiTurns++;
          t[turn.guard.outcome]++;
          for (const v of turn.guard.violations) t.kinds[v.kind] = (t.kinds[v.kind] ?? 0) + 1;
        }
      }
      if (!cancelled) {
        setTasks(all);
        setTally(t);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [state, version]);

  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-2">
      <Card className="shadow-card ring-border [--card-spacing:--spacing(6)]">
        <CardHeader>
          <CardTitle className="font-semibold">Seeded spar reps</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {HEADLINE.map((h) => {
            const task = tasks.find((t) => t.raw_ask.startsWith(h.starts));
            return task ? (
              <Link
                key={h.label}
                href={`/task/${task.id}/spar`}
                className="block text-brand hover:underline"
              >
                {h.label} →
              </Link>
            ) : (
              <p key={h.label} className="text-muted-foreground">
                {h.label}: not found
              </p>
            );
          })}
        </CardContent>
      </Card>

      <Card className="shadow-card ring-border [--card-spacing:--spacing(6)]">
        <CardHeader>
          <CardTitle className="font-semibold">Spar guardrail</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          {tally ? (
            <>
              <p>
                Guarded AI turns: <strong className="tabular-nums">{tally.aiTurns}</strong>
              </p>
              <p className="text-muted-foreground tabular-nums">
                clean {tally.clean} · regenerated {tally.regenerated} · sanitized {tally.sanitized}
              </p>
              <p className="text-muted-foreground">
                Violations:{" "}
                {Object.entries(tally.kinds)
                  .map(([k, n]) => `${k} ${n}`)
                  .join(" · ") || "none yet"}
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">Counting…</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
