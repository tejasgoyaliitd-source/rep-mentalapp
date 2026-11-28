import type { ReactNode } from "react";

import { BottomNav } from "@/components/layout/bottom-nav";
import { Sidebar } from "@/components/layout/sidebar";
import { TopBar } from "@/components/layout/top-bar";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <Sidebar />
      <div className="flex min-h-dvh flex-col md:pl-64">
        <TopBar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-8 pb-28 md:px-10 md:pt-10 md:pb-16">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
