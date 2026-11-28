import { Dumbbell } from "lucide-react";

import { MUSCLE_COPY } from "@/lib/config/muscles";
import { cn } from "@/lib/utils";
import type { Muscle } from "@/types";

export function MuscleBadge({ muscle, className }: { muscle: Muscle; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand-soft-foreground",
        className,
      )}
    >
      <Dumbbell className="size-3.5" aria-hidden />
      {MUSCLE_COPY[muscle].name} muscle
    </span>
  );
}
