import type { Metadata } from "next";
import { Suspense } from "react";

import { ThinkScreen, ThinkSkeleton } from "@/components/think/think-screen";

export const metadata: Metadata = { title: "First thought" };

export default function ThinkPage({ params }: PageProps<"/task/[id]/think">) {
  return (
    <Suspense fallback={<ThinkSkeleton />}>
      {params.then(({ id }) => (
        <ThinkScreen taskId={id} />
      ))}
    </Suspense>
  );
}
