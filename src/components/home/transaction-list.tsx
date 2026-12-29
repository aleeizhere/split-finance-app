"use client";

import { useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { AudioLinesIcon, RotateCwIcon, WalletCardsIcon } from "lucide-react";
import { CategoryIcon } from "@/components/home/category-icon";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { dayLabel, formatMoney, formatSignedMoney, timeLabel } from "@/lib/format";
import { errorMessage } from "@/lib/form-errors";
import { useDayTotals, useTransactions } from "@/lib/queries";
import type { Account, Transaction } from "@/lib/types";
import { cn } from "@/lib/utils";

const list: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035 } },
};

const row: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 380, damping: 30 } },
};

/** Income minus expenses. Old merge entries are neither, the server's totals skip them too. */
function netOf(items: Transaction[]) {
  const cents = items.reduce((sum, { amount, type, category }) => {
    if (category.isSystem) return sum;
    const value = Math.round(Number(amount) * 100);
    return type === "CREDIT" ? sum + value : sum - value;
  }, 0);
  return cents / 100;
}

/**
 * Transactions of the selected account. Switching accounts swaps the whole
 * list: the old one fades out, the new rows rise in one after another.
 */
export function TransactionList({
  account,
  onNewAccount,
  onEdit,
}: {
  account: Account | undefined;
  onNewAccount: () => void;
  onEdit: (transaction: Transaction) => void;
}) {
  return (
    <section aria-labelledby="transactions-heading" className="flex flex-col">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={account?.id ?? "none"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
        >
          {account ? (
            <AccountTransactions account={account} onEdit={onEdit} />
          ) : (
            <NoAccount onNewAccount={onNewAccount} />
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

function AccountTransactions({
  account,
  onEdit,
}: {
  account: Account;
  onEdit: (transaction: Transaction) => void;
}) {
  const query = useTransactions(account.id);
  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  const items = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data],
  );
  const total = query.data?.pages[0]?.total ?? 0;

  // group by day, newest first (the server already sorts by time desc)
  const groups = useMemo(() => {
    const byDay = new Map<string, Transaction[]>();
    for (const item of items) {
      const label = dayLabel(item.time);
      byDay.set(label, [...(byDay.get(label) ?? []), item]);
    }
    return [...byDay];
  }, [items]);

  // the oldest loaded day may go on in the next page, so its rows can't be summed yet:
  // ask the server for that one
  const cutOff = hasNextPage ? items.at(-1)?.time : undefined;
  const cutOffDay = cutOff && dayLabel(cutOff);
  const { data: cutOffTotals } = useDayTotals(account.id, cutOff);

  const netOfDay = (day: string, dayItems: Transaction[]) => {
    if (day !== cutOffDay) return netOf(dayItems);
    return (
      cutOffTotals &&
      Math.round((Number(cutOffTotals.received) - Number(cutOffTotals.spent)) * 100) / 100
    );
  };

  // infinite scroll
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !isFetchingNextPage) void fetchNextPage();
      },
      { rootMargin: "240px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <>
      <SectionHeading count={query.isSuccess ? total : undefined} />

      {query.isPending ? (
        <ListSkeleton />
      ) : query.isError ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl bg-surface px-6 py-8 text-center">
          <p className="text-sm text-muted-foreground">{errorMessage(query.error)}</p>
          <Button variant="hand" className="rounded-full px-4 text-xl" onClick={() => void query.refetch()}>
            <RotateCwIcon /> Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState />
      ) : (
        <motion.div variants={list} initial="hidden" animate="show" className="flex flex-col gap-5">
          {groups.map(([day, dayItems]) => (
            <div key={day} className="flex flex-col gap-2">
              <motion.div
                variants={row}
                className="flex items-baseline justify-between gap-3 pr-4 pl-1 text-xs font-semibold"
              >
                <h3 className="tracking-wide text-muted-foreground uppercase">{day}</h3>
                <DayNet net={netOfDay(day, dayItems)} account={account} />
              </motion.div>
              <ul className="flex flex-col gap-2">
                {dayItems.map((item) => (
                  <motion.li key={item.id} variants={row}>
                    <TransactionRow item={item} account={account} onEdit={onEdit} />
                  </motion.li>
                ))}
              </ul>
            </div>
          ))}
          <div ref={sentinel} className="flex h-10 items-center justify-center">
            {isFetchingNextPage && <Spinner className="text-muted-foreground" />}
          </div>
        </motion.div>
      )}
    </>
  );
}

/** The day's income minus its expenses. Empty until it's known. */
function DayNet({ net, account }: { net: number | undefined; account: Account }) {
  if (net === undefined) return null;
  return (
    <p
      className={cn(
        "tabular-nums",
        net > 0 ? "text-success" : net < 0 ? "text-destructive" : "text-muted-foreground",
      )}
    >
      <span className="sr-only">Day total: </span>
      {formatSignedMoney(net, account.currency)}
    </p>
  );
}

function SectionHeading({ count }: { count?: number }) {
  return (
    <div className="mb-3 flex items-center gap-2.5">
      <span
        className={cn(
          "grid h-6 min-w-6 place-items-center rounded-full bg-lime px-1.5 text-xs font-semibold text-lime-foreground tabular-nums",
          count === undefined && "opacity-0",
        )}
      >
        {count ?? 0}
      </span>
      <h2 id="transactions-heading" className="text-sm font-semibold tracking-wide uppercase">
        Transactions
      </h2>
    </div>
  );
}

function TransactionRow({
  item,
  account,
  onEdit,
}: {
  item: Transaction;
  account: Account;
  onEdit: (transaction: Transaction) => void;
}) {
  const isCredit = item.type === "CREDIT";
  const className = "flex w-full items-center gap-3 rounded-3xl bg-surface p-3 pr-4 text-left";

  const content = (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-background">
        <CategoryIcon categoryKey={item.category.key} className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">
          {item.description || item.category.name}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {item.description ? `${item.category.name} · ` : ""}
          {timeLabel(item.time)}
        </span>
      </span>
      <span
        className={cn(
          "shrink-0 text-[15px] font-semibold tabular-nums",
          isCredit ? "text-success" : "text-foreground",
        )}
      >
        {isCredit ? "+" : "−"}
        {formatMoney(item.amount, account.currency)}
      </span>
    </>
  );

  // merge entries belong to two accounts at once, so the server keeps them fixed
  if (item.category.isSystem) return <div className={className}>{content}</div>;

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      onClick={() => onEdit(item)}
      aria-haspopup="dialog"
      className={className}
    >
      {content}
    </motion.button>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-label="Loading transactions">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-3xl bg-surface p-3">
          <Skeleton className="size-11 rounded-full bg-background" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-2/3 bg-background" />
            <Skeleton className="h-3 w-1/3 bg-background" />
          </div>
          <Skeleton className="h-4 w-16 bg-background" />
        </div>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center rounded-3xl bg-surface px-6 py-9 text-center"
    >
      <span className="grid size-14 place-items-center rounded-full bg-lime text-lime-foreground">
        <AudioLinesIcon className="size-6" />
      </span>
      <p className="mt-4 font-hand text-3xl">Nothing here yet</p>
      <p className="mt-1 max-w-60 text-sm text-muted-foreground">
        Tap “Add an expense” and just say what you spent.
      </p>
    </motion.div>
  );
}

function NoAccount({ onNewAccount }: { onNewAccount: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-3xl bg-surface px-6 py-9 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-background">
        <WalletCardsIcon className="size-6" />
      </span>
      <p className="mt-4 font-hand text-3xl">Add an account</p>
      <p className="mt-1 max-w-64 text-sm text-muted-foreground">
        Your expenses are kept per account: a bank, a wallet, or cash.
      </p>
      <Button variant="hand" className="mt-4 h-10 rounded-full px-5 text-2xl" onClick={onNewAccount}>
        Create an account
      </Button>
    </div>
  );
}
