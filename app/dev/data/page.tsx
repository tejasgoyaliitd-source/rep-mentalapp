import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DataCounts } from "@/components/dev/data-counts";
import { SparDebug } from "@/components/dev/spar-debug";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = { title: "Dev: data", robots: { index: false } };

/** Sanity-check page for the data layer. Not available in production builds. */
export default function DevDataPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <>
      <PageHeader
        eyebrow="Dev only"
        title="Data check"
        description="Row counts per table from whichever repository is active right now."
      />
      <DataCounts />
      <SparDebug />
    </>
  );
}
