"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { HomeScreen, HomeSkeleton } from "@/components/gym/home-screen";
import { Landing } from "@/components/landing/landing";
import { useRepository } from "@/lib/db/provider";
import { isOnboarded } from "@/lib/onboarding";

/**
 * "/" for everyone: first-time visitors get the landing page; once they've chosen the demo
 * or signed in, it's Today's gym. Signed-in users who haven't onboarded go to /onboarding.
 */
export function HomeGate() {
  const { state } = useRepository();
  const router = useRouter();
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    if (state.status !== "ready" || state.reason !== "signed-in") return;
    let cancelled = false;
    void state.repo.getCurrentUser().then((u) => {
      if (!cancelled && u && !isOnboarded(u.id)) {
        setNeedsOnboarding(true);
        router.replace("/onboarding");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [state, router]);

  if (needsOnboarding) return <HomeSkeleton />;
  if (state.status === "loading") {
    // Server-rendered landing for new visitors (fast first paint); the inline script in the
    // layout hides it for returning ones before paint, so they see the skeleton instead.
    return (
      <>
        <div className="landing-for-new">
          <Landing />
        </div>
        <div className="skeleton-for-returning">
          <HomeSkeleton />
        </div>
      </>
    );
  }
  if (!state.entered) return <Landing />;
  return <HomeScreen />;
}
