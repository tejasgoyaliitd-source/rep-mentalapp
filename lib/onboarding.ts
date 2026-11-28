import { safeStorage } from "@/lib/db/safe-storage";

/** Per-user, per-browser flag: has this signed-in user been through the 3-step onboarding? */
const key = (userId: string) => `reps:onboarded:${userId}`;

export function isOnboarded(userId: string): boolean {
  return safeStorage.get(key(userId)) === "1";
}

export function markOnboarded(userId: string): void {
  safeStorage.set(key(userId), "1");
}
