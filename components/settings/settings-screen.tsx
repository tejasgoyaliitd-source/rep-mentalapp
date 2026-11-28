"use client";

import { Loader2, LogOut, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useRepository } from "@/lib/db/provider";
import { getSupabaseClient } from "@/lib/db/supabase/client";
import type { User } from "@/types";

export function SettingsScreen() {
  const router = useRouter();
  const { state, leaveDemo, refresh, version } = useRepository();
  const [user, setUser] = useState<User | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const demo = state.status === "ready" && state.mode === "demo";

  useEffect(() => {
    if (state.status !== "ready") return;
    void state.repo
      .getCurrentUser()
      .then(setUser)
      .catch(() => setUser(null));
  }, [state, version]);

  if (state.status !== "ready")
    return <div className="mx-auto h-64 max-w-xl animate-pulse rounded-xl bg-muted" />;
  const repo = state.repo;

  async function toggleKeepText() {
    if (!user) return;
    const next = !user.keep_full_text;
    setUser(await repo.updateUser({ keep_full_text: next }));
    toast(
      next ? "Full text will be kept for your journal." : "Only scores and takeaways will be kept.",
    );
  }

  async function deleteEverything() {
    setBusy(true);
    try {
      await repo.deleteAllMyData();
      if (!demo) await getSupabaseClient().auth.signOut();
      toast.success(demo ? "Demo reset to the original seed." : "Your data is deleted.");
      refresh();
      router.replace("/");
    } catch {
      toast.error("Couldn't delete everything. Try again.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  async function signOut() {
    await getSupabaseClient()
      .auth.signOut()
      .catch(() => undefined);
    refresh();
    router.replace("/");
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Settings</h1>
        <p className="mt-2 text-muted-foreground">
          {demo
            ? "You're in the demo as Tejas. Nothing here leaves your browser."
            : `Signed in${user ? ` as ${user.name}` : ""}.`}
        </p>
      </div>

      <section
        aria-label="Privacy"
        className="rounded-xl bg-surface p-5 shadow-card ring-1 ring-border"
      >
        <h2 className="font-semibold">Privacy</h2>
        <div className="mt-3 flex items-start justify-between gap-4">
          <div>
            <p id="keep-label" className="text-sm font-medium">
              Keep full text for my journal
            </p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Off by default: once a rep is done we keep your scores, the three columns and your
              takeaway, and clear the drafts.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(user?.keep_full_text)}
            aria-labelledby="keep-label"
            disabled={!user}
            onClick={() => void toggleKeepText()}
            className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${user?.keep_full_text ? "bg-brand" : "bg-muted ring-1 ring-border"}`}
          >
            <span
              className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${user?.keep_full_text ? "left-6" : "left-1"}`}
            />
          </button>
        </div>
      </section>

      <section
        aria-label="Your data"
        className="rounded-xl bg-surface p-5 shadow-card ring-1 ring-border"
      >
        <h2 className="font-semibold">Your data</h2>
        {confirming ? (
          <div
            className="mt-3 rounded-lg bg-destructive/5 p-4 ring-1 ring-destructive/30"
            role="alertdialog"
            aria-label="Confirm delete"
          >
            <p className="text-sm font-medium">
              {demo
                ? "This resets the demo to its original 3 weeks. Your changes are lost."
                : "This permanently deletes every rep, score, card and snapshot. It can't be undone."}
            </p>
            <div className="mt-3 flex gap-2">
              <Button variant="destructive" disabled={busy} onClick={() => void deleteEverything()}>
                {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Trash2 aria-hidden />}
                {demo ? "Reset demo" : "Delete everything"}
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" className="mt-3" onClick={() => setConfirming(true)}>
            <Trash2 aria-hidden /> {demo ? "Reset demo data" : "Delete my data"}
          </Button>
        )}
      </section>

      <section
        aria-label="Account"
        className="rounded-xl bg-surface p-5 shadow-card ring-1 ring-border"
      >
        {demo ? (
          <Button
            variant="outline"
            onClick={() => {
              leaveDemo();
              router.replace("/");
            }}
          >
            <LogOut aria-hidden /> Leave the demo
          </Button>
        ) : (
          <Button variant="outline" onClick={() => void signOut()}>
            <LogOut aria-hidden /> Sign out
          </Button>
        )}
      </section>
    </div>
  );
}
