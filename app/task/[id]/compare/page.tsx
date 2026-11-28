import type { Metadata } from "next";
import { Suspense } from "react";

import { CompareScreen, CompareSkeleton } from "@/components/compare/compare-screen";

export const metadata: Metadata = { title: "You vs AI" };

export default function ComparePage({ params }: PageProps<"/task/[id]/compare">) {
  return (
    <Suspense fallback={<CompareSkeleton />}>
      {params.then(({ id }) => (
        <CompareScreen taskId={id} />
      ))}
    </Suspense>
  );
}
