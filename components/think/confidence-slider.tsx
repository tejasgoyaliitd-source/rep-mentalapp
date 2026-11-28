"use client";

import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

const STOPS = [
  { at: 0, label: "Total guess" },
  { at: 50, label: "Pretty sure" },
  { at: 100, label: "Would bet on it" },
] as const;

export function confidenceLabel(value: number): string {
  if (value < 34) return STOPS[0].label;
  if (value < 67) return STOPS[1].label;
  return STOPS[2].label;
}

export function ConfidenceSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  const current = confidenceLabel(value);
  return (
    <div className="rounded-xl bg-surface p-5 shadow-card ring-1 ring-border">
      <div className="flex items-baseline justify-between gap-3">
        <p id="confidence-label" className="text-sm font-medium">
          How sure are you?
        </p>
        <p className="text-sm text-brand tabular-nums">
          {value}% · {current}
        </p>
      </div>
      <Slider
        aria-labelledby="confidence-label"
        aria-valuetext={`${value}%, ${current}`}
        value={[value]}
        onValueChange={([v]) => onChange(v)}
        min={0}
        max={100}
        step={5}
        className="mt-5 py-2"
      />
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        {STOPS.map((s) => (
          <span key={s.at} className={cn(s.label === current && "font-medium text-foreground")}>
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}
