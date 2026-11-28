import type { LucideIcon } from "lucide-react";

interface ComingSoonProps {
  icon: LucideIcon;
  title: string;
  body: string;
}

/** Placeholder block for screens we haven't built yet. */
export function ComingSoon({ icon: Icon, title, body }: ComingSoonProps) {
  return (
    <div className="mt-10 flex flex-col items-center rounded-xl border border-dashed border-border bg-surface px-6 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-xl bg-brand-soft text-brand">
        <Icon className="size-6" aria-hidden />
      </span>
      <p className="mt-5 font-semibold">{title}</p>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{body}</p>
    </div>
  );
}
