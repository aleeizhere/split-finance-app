"use client";

import { useId } from "react";
import { motion } from "motion/react";
import type { TransactionType } from "@/lib/types";
import { cn } from "@/lib/utils";

const options: [TransactionType, string][] = [
  ["DEBIT", "Expense"],
  ["CREDIT", "Income"],
];

/** Expense / income switch. */
export function TypeSwitch({
  value,
  onChange,
}: {
  value: TransactionType;
  onChange: (type: TransactionType) => void;
}) {
  const pillId = useId();
  return (
    <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 rounded-full bg-muted p-1">
      {options.map(([type, label]) => {
        const checked = value === type;
        return (
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onChange(type)}
            className="relative h-10 rounded-full text-sm font-semibold"
          >
            {checked && (
              <motion.span
                layoutId={pillId}
                className="absolute inset-0 rounded-full bg-background shadow-sm"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className={cn("relative", !checked && "text-muted-foreground")}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
