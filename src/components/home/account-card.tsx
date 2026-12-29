"use client";

import { motion } from "motion/react";
import { EllipsisIcon, PlusIcon } from "lucide-react";
import { CurrencyFlag } from "@/components/ui/currency-flag";
import { AnimatedMoney } from "@/components/home/animated-money";
import { formatMoney, titleCase } from "@/lib/format";
import { useCardView } from "@/lib/card-view";
import type { Account } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Bank-card style account: lime when it's the selected one, black otherwise.
 * The "pocket" strip under the card holds the currency and the Manage button.
 */
export function AccountCard({
  account,
  active,
  onManage,
}: {
  account: Account;
  active: boolean;
  onManage: () => void;
}) {
  const { amount, period } = useCardView();
  const totals = period === "today" ? account.today : account;
  const other = amount === "spent" ? "received" : "spent";

  return (
    <div
      className={cn(
        // pocket: banded in its own colour, dark to light
        "band flex h-full flex-col rounded-[1.75rem]",
        active ? "text-lime-foreground [--band:var(--olive)]" : "text-white [--band:#262626]",
      )}
    >
      <div
        className={cn(
          "band relative flex flex-1 flex-col justify-between gap-6 rounded-[1.75rem] px-5 pt-5 pb-6",
          active ? "[--band:var(--lime)]" : "border border-white/10 [--band:#141414]",
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className={cn("text-xs font-medium", active ? "text-black/60" : "text-white/60")}>
              {amount === "spent" ? "Spent" : "Received"} {period === "today" ? "today" : "this month"}
            </p>
            <p className="mt-1.5 text-[2rem] leading-none font-medium tracking-tight">
              <AnimatedMoney value={Number(totals[amount])} currency={account.currency} />
            </p>
            <p
              className={cn(
                "mt-2 text-sm tabular-nums",
                active ? "text-black/70" : "text-white/60",
              )}
            >
              {formatMoney(totals[other], account.currency)} {other}
            </p>
          </div>
          <span
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold",
              active ? "bg-white text-black" : "bg-white/10 text-white",
            )}
          >
            <CurrencyFlag code={account.currency.code} />
            <span className="sr-only">{account.currency.code}</span>
          </span>
        </div>
        <p className="truncate text-[15px] font-medium">{titleCase(account.accountName)}</p>
        {/* little handle, like the card in the design */}
        <span
          aria-hidden
          className={cn(
            "absolute bottom-2 left-1/2 h-1 w-8 -translate-x-1/2 rounded-full",
            active ? "bg-black/15" : "bg-white/15",
          )}
        />
      </div>
      <div className="flex items-center justify-between gap-3 py-2 pr-2 pl-5">
        <span className={cn("truncate text-sm", active ? "text-black/70" : "text-white/60")}>
          {account.currency.name}
        </span>
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={onManage}
          tabIndex={active ? 0 : -1}
          className={cn(
            "flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold",
            active ? "bg-black/10" : "bg-white/10",
          )}
        >
          Manage
          <EllipsisIcon className="size-4" />
        </motion.button>
      </div>
    </div>
  );
}

export function NewAccountCard({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      tabIndex={active ? 0 : -1}
      className={cn(
        "flex h-full min-h-[13.5rem] w-full flex-col items-center justify-center gap-3 rounded-[1.75rem] border-2 border-dashed transition-colors duration-300",
        active
          ? "border-olive bg-card text-foreground"
          : "border-white/20 bg-[#141414] text-white",
      )}
    >
      <span className="grid size-12 place-items-center rounded-2xl bg-lime text-lime-foreground">
        <PlusIcon className="size-6" />
      </span>
      <span className="font-hand text-3xl">New account</span>
      <span className="text-sm opacity-60">A bank, a wallet, or cash</span>
    </motion.button>
  );
}

export function AccountCardSkeleton() {
  return <div className="h-[13.5rem] animate-pulse rounded-[1.75rem] bg-[#1c1c1c]" />;
}
