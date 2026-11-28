import type { Metadata } from "next";

import { RecallScreen } from "@/components/recall/recall-screen";

export const metadata: Metadata = { title: "Recall" };

export default function Page() {
  return <RecallScreen />;
}
