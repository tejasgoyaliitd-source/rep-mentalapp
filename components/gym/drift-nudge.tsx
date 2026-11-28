import { Compass } from "lucide-react";
import Link from "next/link";

/** Shown on home only when drift < 0. Gentle on purpose: a nudge, never an alarm. */
export function DriftNudge({ drift }: { drift: number }) {
  if (drift >= 0) return null;
  return (
    <div className="flex items-start gap-3 rounded-xl bg-brand-soft/60 px-4 py-3 text-sm ring-1 ring-brand/20">
      <Compass className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
      <p>
        <span className="font-medium">Small drift this month ({drift}).</span> You&apos;ve leaned on
        AI a little more than your 3-month average. One honest rep today evens it out.{" "}
        <Link href="/ask" className="font-medium text-brand underline-offset-4 hover:underline">
          Start one
        </Link>
      </p>
    </div>
  );
}
