import type { Metadata } from "next";
import { Suspense } from "react";

import { AskFromQuery } from "@/components/ask/ask-from-query";
import { AskScreen } from "@/components/ask/ask-screen";

export const metadata: Metadata = { title: "Ask" };

export default function AskPage() {
  return (
    <Suspense fallback={<AskScreen />}>
      <AskFromQuery />
    </Suspense>
  );
}
