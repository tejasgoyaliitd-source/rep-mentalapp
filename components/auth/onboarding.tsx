"use client";

import { ArrowRight, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MUSCLE_COPY } from "@/lib/config/muscles";
import { useRepository } from "@/lib/db/provider";
import { safeStorage } from "@/lib/db/safe-storage";
import { markOnboarded } from "@/lib/onboarding";
import { cn } from "@/lib/utils";
import type { Muscle } from "@/types";
import { DB_ENUMS } from "@/types/enums";

const MUSCLES = DB_ENUMS.muscle as readonly Muscle[];

/** Three short steps for a real (signed-in) user with an empty profile. */
export function Onboarding() {
  const router = useRouter();
  const { state } = useRepository();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<Muscle[]>([]);
  const [saving, setSaving] = useState(false);

  async function finish() {
    if (state.status !== "ready") return;
    setSaving(true);
    const user = await state.repo.getCurrentUser().catch(() => null);
    if (user) {
      if (name.trim()) await state.repo.updateUser({ name: name.trim() }).catch(() => undefined);
      markOnboarded(user.id);
    }
    safeStorage.set("reps:focus-muscles", JSON.stringify(picked));
    router.replace("/ask");
  }

  const dots = (
    <div className="flex gap-1.5" aria-label={`Step ${step + 1} of 3`}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={cn("h-1.5 w-8 rounded-full", i <= step ? "bg-brand" : "bg-muted")}
        />
      ))}
    </div>
  );

  return (
    <div className="mx-auto mt-4 max-w-lg rounded-xl bg-surface p-6 shadow-card ring-1 ring-border md:p-8">
      {dots}
      {step === 0 ? (
        <div className="mt-6">
          <h1 className="text-xl font-semibold">Welcome to the gym. What should we call you?</h1>
          <Input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && setStep(1)}
            placeholder="Your first name"
            aria-label="Your first name"
            maxLength={80}
            className="mt-4 h-11 text-base md:text-sm"
          />
          <Button onClick={() => setStep(1)} className="mt-5 h-11 rounded-xl">
            Next <ArrowRight aria-hidden />
          </Button>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="mt-6">
          <h1 className="text-xl font-semibold">What do you ask AI for most?</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pick any. These are the muscles we&apos;ll train first.
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2" role="group" aria-label="Muscles">
            {MUSCLES.map((m) => {
              const on = picked.includes(m);
              return (
                <button
                  key={m}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked((p) => (on ? p.filter((x) => x !== m) : [...p, m]))}
                  className={cn(
                    "rounded-xl px-4 py-3 text-left ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    on ? "bg-brand-soft ring-brand/40" : "bg-surface ring-border hover:bg-muted/50",
                  )}
                >
                  <span className="flex items-center justify-between font-medium">
                    {MUSCLE_COPY[m].name}{" "}
                    {on ? <Check className="size-4 text-brand" aria-hidden /> : null}
                  </span>
                  <span className="text-xs text-muted-foreground">{MUSCLE_COPY[m].blurb}</span>
                </button>
              );
            })}
          </div>
          <Button onClick={() => setStep(2)} className="mt-5 h-11 rounded-xl">
            Next <ArrowRight aria-hidden />
          </Button>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="mt-6">
          <h1 className="text-xl font-semibold">How a rep works</h1>
          <ol className="mt-4 space-y-3 text-[15px]">
            <li>
              <span className="font-semibold">1. Ask.</span> Paste what you were about to ask AI.
              Busywork goes straight through.
            </li>
            <li>
              <span className="font-semibold">2. First thought.</span> Write your own rough take.
              One honest rep unlocks AI.
            </li>
            <li>
              <span className="font-semibold">3. Spar.</span> AI pushes back but never writes it for
              you. Hints cost a little independence.
            </li>
            <li>
              <span className="font-semibold">4. Own it.</span> See what was only yours, write the
              final, keep the takeaway.
            </li>
          </ol>
          <Button
            onClick={() => void finish()}
            disabled={saving}
            className="mt-6 h-12 rounded-xl px-6 text-base"
          >
            Start my first rep <ArrowRight aria-hidden />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
