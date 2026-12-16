"use client";

import { useEffect } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { moneyParts } from "@/lib/format";
import type { Currency } from "@/lib/types";

/** Balance that counts to its new value whenever it changes. */
export function AnimatedMoney({
  value,
  currency,
}: {
  value: number;
  currency: Pick<Currency, "symbol">;
}) {
  const current = useMotionValue(value);
  const whole = useTransform(current, (v) => moneyParts(v, currency).whole);
  const cents = useTransform(current, (v) => moneyParts(v, currency).cents);
  const prefix = moneyParts(value, currency).prefix;

  useEffect(() => {
    const controls = animate(current, value, { duration: 0.8, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [current, value]);

  return (
    <span className="inline-flex items-baseline tabular-nums">
      <span className="mr-0.5 text-[0.6em] font-medium">{prefix}</span>
      <motion.span>{whole}</motion.span>
      <span className="text-[0.55em] font-medium opacity-70">
        .<motion.span>{cents}</motion.span>
      </span>
    </span>
  );
}
