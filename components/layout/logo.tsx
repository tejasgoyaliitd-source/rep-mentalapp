import Link from "next/link";
import { Dumbbell } from "lucide-react";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Reps home">
      <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-brand-foreground">
        <Dumbbell className="size-4" aria-hidden />
      </span>
      <span className="text-lg font-semibold tracking-tight">Reps</span>
    </Link>
  );
}
