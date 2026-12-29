"use client";

import { useId } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

/** Two-way switch with a pill that slides to the chosen option. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** read out by screen readers */
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  const pillId = useId();
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 rounded-full bg-muted p-1">
      {options.map(([option, text]) => {
        const checked = value === option;
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(option)}
            className="relative h-10 rounded-full text-sm font-semibold"
          >
            {checked && (
              <motion.span
                layoutId={pillId}
                className="absolute inset-0 rounded-full bg-background shadow-sm"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className={cn("relative", !checked && "text-muted-foreground")}>{text}</span>
          </button>
        );
      })}
    </div>
  );
}
