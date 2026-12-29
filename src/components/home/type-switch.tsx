"use client";

import { Segmented } from "@/components/home/segmented";
import type { TransactionType } from "@/lib/types";

const options = [
  ["DEBIT", "Expense"],
  ["CREDIT", "Income"],
] as const;

/** Expense / income switch. */
export function TypeSwitch({
  value,
  onChange,
}: {
  value: TransactionType;
  onChange: (type: TransactionType) => void;
}) {
  return <Segmented label="Type" options={options} value={value} onChange={onChange} />;
}
