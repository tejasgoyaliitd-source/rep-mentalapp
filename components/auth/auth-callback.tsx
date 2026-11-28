"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { exitDemoMode } from "@/lib/db/mode";
import { useRepository } from "@/lib/db/provider";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/db/supabase/client";
import { identify } from "@/lib/analytics";
import { isOnboarded } from "@/lib/onboarding";

/** Lands here from the magic link: exchange the code, leave demo mode, then onboarding or home. */
export function AuthCallback() {
  const router = useRouter();
  const code = useSearchParams().get("code");
  const { refresh } = useRepository();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;
    void (async () => {
      try {
        const sb = getSupabaseClient();
        if (code) {
          const { error } = await sb.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }
        const { data } = await sb.auth.getSession();
        if (!data.session) throw new Error("no session");
        exitDemoMode();
        refresh();
        identify(data.session.user.id);
        if (!cancelled) router.replace(isOnboarded(data.session.user.id) ? "/" : "/onboarding");
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code, refresh, router]);

  if (failed || !isSupabaseConfigured()) {
    return (
      <div
        className="mx-auto mt-10 max-w-md rounded-xl bg-surface p-8 text-center shadow-card ring-1 ring-border"
        role="alert"
      >
        <p className="font-semibold">That sign-in link didn&apos;t work</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Links expire after a while and work once. Ask for a fresh one.
        </p>
        <Button asChild className="mt-5 h-11 rounded-xl">
          <Link href="/login">Get a new link</Link>
        </Button>
      </div>
    );
  }
  return (
    <p className="mt-10 flex items-center justify-center gap-2 text-muted-foreground">
      <Loader2 className="size-4 animate-spin text-brand" aria-hidden /> Signing you in…
    </p>
  );
}
