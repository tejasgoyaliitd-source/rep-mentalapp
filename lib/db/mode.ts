import { DemoRepository } from "@/lib/db/demo/demo-repository";
import type { Repository } from "@/lib/db/repository";
import { safeStorage } from "@/lib/db/safe-storage";
import { isSupabaseConfigured } from "@/lib/db/supabase/config";

const DEMO_FLAG_KEY = "reps:data-mode";

/** Why the active repo was chosen. Shown on /dev/data. */
export type ModeReason =
  | "no-supabase-env" // NEXT_PUBLIC_SUPABASE_* missing
  | "user-chose-demo" // clicked "Try the demo"
  | "signed-out" // Supabase is configured but nobody is signed in
  | "supabase-error" // Supabase threw while checking the session
  | "signed-in";

export interface ResolvedRepository {
  repo: Repository;
  reason: ModeReason;
}

let demoRepo: DemoRepository | null = null;
export function getDemoRepository(): DemoRepository {
  demoRepo ??= new DemoRepository();
  return demoRepo;
}

export function enterDemoMode(): void {
  safeStorage.set(DEMO_FLAG_KEY, "demo");
}

/** Has this browser picked "Try the demo"? (Landing page shows until it has, or the user signs in.) */
export function hasChosenDemo(): boolean {
  return safeStorage.get(DEMO_FLAG_KEY) === "demo";
}

export function exitDemoMode(): void {
  safeStorage.remove(DEMO_FLAG_KEY);
}

/**
 * Pick the repo. Demo wins whenever Supabase can't serve a real user,
 * so the deployed link always shows a working, lived-in account.
 */
export async function resolveRepository(): Promise<ResolvedRepository> {
  if (!isSupabaseConfigured()) return { repo: getDemoRepository(), reason: "no-supabase-env" };
  if (safeStorage.get(DEMO_FLAG_KEY) === "demo") {
    return { repo: getDemoRepository(), reason: "user-chose-demo" };
  }

  try {
    // supabase-js is only downloaded when Supabase is configured.
    const [{ getSupabaseClient }, { SupabaseRepository }] = await Promise.all([
      import("@/lib/db/supabase/client"),
      import("@/lib/db/supabase/supabase-repository"),
    ]);
    const client = getSupabaseClient();
    const { data, error } = await client.auth.getSession();
    if (error) return { repo: getDemoRepository(), reason: "supabase-error" };
    if (!data.session) return { repo: getDemoRepository(), reason: "signed-out" };
    return { repo: new SupabaseRepository(client), reason: "signed-in" };
  } catch {
    return { repo: getDemoRepository(), reason: "supabase-error" };
  }
}
