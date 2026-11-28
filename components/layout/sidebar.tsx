import { Suspense } from "react";

import { Logo } from "@/components/layout/logo";
import { SidebarLinks } from "@/components/layout/nav-links";

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar px-4 py-6 md:flex">
      <div className="px-2">
        <Logo />
      </div>

      <nav aria-label="Main" className="mt-10 flex-1">
        <Suspense fallback={null}>
          <SidebarLinks />
        </Suspense>
      </nav>

      <div className="rounded-xl bg-brand-soft p-4 text-sm text-brand-soft-foreground">
        <p className="font-semibold">Ek rep pehle, phir AI.</p>
        <p className="mt-1 text-brand-soft-foreground/80">
          One honest attempt of your own, then AI joins the session.
        </p>
      </div>
    </aside>
  );
}
