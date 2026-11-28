import { Suspense } from "react";

import { BottomNavLinks } from "@/components/layout/nav-links";

export function BottomNav() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <Suspense fallback={null}>
        <BottomNavLinks />
      </Suspense>
    </nav>
  );
}
