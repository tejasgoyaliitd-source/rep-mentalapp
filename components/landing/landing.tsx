"use client";

import { ArrowRight, Brain, Dumbbell, Swords, Trophy } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { useRepository } from "@/lib/db/provider";
import { isSupabaseConfigured } from "@/lib/db/supabase/config";

const STEPS = [
  {
    icon: Brain,
    title: "One rep first",
    body: "Paste what you were about to ask AI. Busywork goes straight through; thinking tasks start with your own attempt.",
  },
  {
    icon: Swords,
    title: "Then spar",
    body: "AI critiques, questions and stretches your take, but never rewrites it for you.",
  },
  {
    icon: Trophy,
    title: "See what was yours",
    body: "You vs AI shows what only you brought, and your thinking fitness tracks it week to week.",
  },
];

/** First-time visitors see this. Demo mode is one click away and never needs a backend. */
export function Landing() {
  const { tryDemo } = useRepository();
  const canSignIn = isSupabaseConfigured();

  return (
    <div className="mx-auto max-w-3xl py-6 md:py-12">
      <span className="flex size-12 items-center justify-center rounded-xl bg-brand text-brand-foreground">
        <Dumbbell className="size-6" aria-hidden />
      </span>
      <h1 className="mt-6 text-3xl font-semibold tracking-tight md:text-5xl md:leading-tight">
        A gym for your own thinking.
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
        We all ask AI first now. The outputs get better, our thinking gets weaker. Reps puts one
        honest rep of your own before the AI. Ek rep pehle, phir AI.
      </p>

      <ul className="mt-10 grid gap-4 sm:grid-cols-3">
        {STEPS.map(({ icon: Icon, title, body }) => (
          <li key={title} className="rounded-xl bg-surface p-5 shadow-card ring-1 ring-border">
            <Icon className="size-5 text-brand" aria-hidden />
            <p className="mt-3 font-semibold">{title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{body}</p>
          </li>
        ))}
      </ul>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Button onClick={tryDemo} size="lg" className="h-14 rounded-xl px-8 text-base">
          Try the demo as Tejas <ArrowRight aria-hidden />
        </Button>
        {canSignIn ? (
          <Button asChild size="lg" variant="outline" className="h-14 rounded-xl px-8 text-base">
            <Link href="/login">Sign in with email</Link>
          </Button>
        ) : null}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        The demo is a lived-in account (3 weeks of reps by a final-year student in placement
        season). It runs entirely in your browser, no sign-up.
      </p>
    </div>
  );
}
