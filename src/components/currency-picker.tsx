"use client";

import { motion } from "motion/react";
import { RotateCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CurrencyFlag } from "@/components/ui/currency-flag";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/form-errors";
import { useCurrencies } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** Grid of currencies (flag, code, symbol) that works as a radio group. */
export function CurrencyPicker({
  value,
  onChange,
  labelledBy,
}: {
  /** currency id, or "" when nothing is picked yet */
  value: string;
  onChange: (currencyId: string) => void;
  labelledBy: string;
}) {
  const currencies = useCurrencies();

  if (currencies.isPending) {
    return (
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-14 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (currencies.isError) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-surface px-4 py-4 text-center">
        <p className="text-sm text-muted-foreground">{errorMessage(currencies.error)}</p>
        <Button
          type="button"
          variant="hand"
          className="rounded-full px-4 text-xl"
          onClick={() => void currencies.refetch()}
        >
          <RotateCwIcon /> Try again
        </Button>
      </div>
    );
  }

  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid grid-cols-3 gap-2">
      {currencies.data.map((currency) => {
        const checked = value === currency.id;
        return (
          <motion.button
            key={currency.id}
            type="button"
            role="radio"
            aria-checked={checked}
            title={currency.name}
            whileTap={{ scale: 0.95 }}
            onClick={() => onChange(currency.id)}
            className={cn(
              "flex h-14 flex-col items-center justify-center rounded-2xl border-2 transition-colors",
              checked
                ? "border-foreground bg-foreground text-background"
                : "border-transparent bg-muted text-foreground",
            )}
          >
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <CurrencyFlag code={currency.code} />
              {currency.code}
            </span>
            <span className="text-xs opacity-60">{currency.symbol}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
