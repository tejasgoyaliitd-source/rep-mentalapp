import type { Metadata } from "next";
import { Suspense } from "react";

import { SparScreen } from "@/components/spar/spar-screen";

export const metadata: Metadata = { title: "Spar" };

export default function SparPage({ params }: PageProps<"/task/[id]/spar">) {
  return (
    <Suspense fallback={null}>
      {params.then(({ id }) => (
        <SparScreen taskId={id} />
      ))}
    </Suspense>
  );
}
