import { AE, AU, CA, EU, GB, IN, PK, SA, US } from "country-flag-icons/react/3x2";
import { cn } from "@/lib/utils";

type FlagComponent = typeof US;

/** Currency code → flag of the country (or union) that issues it. */
const FLAGS: Record<string, FlagComponent> = {
  PKR: PK,
  USD: US,
  EUR: EU,
  GBP: GB,
  AED: AE,
  SAR: SA,
  INR: IN,
  CAD: CA,
  AUD: AU,
};

/**
 * Small 3:2 flag for a currency code. Renders nothing for codes we don't
 * have a flag for, so callers can drop it in unconditionally.
 */
export function CurrencyFlag({ code, className }: { code: string; className?: string }) {
  const Flag = FLAGS[code.toUpperCase()];
  if (!Flag) return null;
  return (
    <Flag
      aria-hidden
      className={cn("inline-block h-3 w-[1.125rem] shrink-0 rounded-[2px] shadow-[0_0_0_1px_rgb(0_0_0/0.08)]", className)}
    />
  );
}
