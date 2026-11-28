import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MetricsScreen } from "@/components/dev/metrics-screen";

export const metadata: Metadata = { title: "Dev: metrics", robots: { index: false } };

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <MetricsScreen />;
}
