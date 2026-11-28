"use client";

import { Loader2, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/db/supabase/client";

/** Magic-link sign-in. No passwords anywhere. */
export function LoginForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  if (!isSupabaseConfigured()) {
    return (
      <div className="mx-auto mt-6 max-w-md rounded-xl bg-surface p-8 shadow-card ring-1 ring-border">
        <h1 className="text-xl font-semibold">Sign-in isn&apos;t set up here</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This deployment runs without a database. The demo has everything, try it as Tejas.
        </p>
        <Button asChild className="mt-5 h-11 rounded-xl">
          <Link href="/">Back</Link>
        </Button>
      </div>
    );
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || state === "sending") return;
    setState("sending");
    const { error: err } = await getSupabaseClient().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (err) {
      setError(err.message);
      setState("error");
    } else setState("sent");
  }

  return (
    <div className="mx-auto mt-6 max-w-md rounded-xl bg-surface p-8 shadow-card ring-1 ring-border">
      <h1 className="text-xl font-semibold">Sign in to Reps</h1>
      {state === "sent" ? (
        <div className="mt-4" role="status">
          <p className="flex items-center gap-2 font-medium">
            <Mail className="size-4 text-brand" aria-hidden /> Check your inbox
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            We sent a sign-in link to {email}. Open it on this device.
          </p>
        </div>
      ) : (
        <form onSubmit={(e) => void send(e)} className="mt-4 space-y-3">
          <label htmlFor="email" className="block text-sm font-medium">
            Email
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@college.edu"
            className="h-11 text-base md:text-sm"
          />
          {state === "error" ? (
            <p className="text-sm text-destructive" role="alert">
              {error || "Couldn't send the link. Try again."}
            </p>
          ) : null}
          <Button type="submit" disabled={state === "sending"} className="h-11 w-full rounded-xl">
            {state === "sending" ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <Mail aria-hidden />
            )}
            Email me a magic link
          </Button>
          <p className="text-xs text-muted-foreground">
            New here? The same link creates your account, with an empty profile.
          </p>
        </form>
      )}
    </div>
  );
}
