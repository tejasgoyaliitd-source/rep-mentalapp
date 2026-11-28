import type { Metadata } from "next";

import { JournalScreen } from "@/components/journal/journal-screen";

export const metadata: Metadata = { title: "Journal" };

export default function Page() {
  return <JournalScreen />;
}
