"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronRightIcon,
  GitMergeIcon,
  PencilLineIcon,
  PowerIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { FormAlert, authInputClass } from "@/components/auth/form-parts";
import { Segmented } from "@/components/home/segmented";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api";
import { setCardView, useCardView } from "@/lib/card-view";
import { formatMoney, titleCase } from "@/lib/format";
import { errorMessage } from "@/lib/form-errors";
import { useDeactivateAccount, useMergeAccounts, useRenameAccount } from "@/lib/queries";
import type { Account } from "@/lib/types";
import { cn } from "@/lib/utils";

type View = "menu" | "rename" | "merge" | "deactivate";

const titles: Record<View, string> = {
  menu: "Manage account",
  rename: "Rename account",
  merge: "Merge into another",
  deactivate: "Deactivate account",
};

/**
 * One bottom sheet for everything you can do to an account. Each action is a
 * sub-view that slides in over the menu.
 */
export function AccountActionsDrawer({
  account,
  accounts,
  open,
  onOpenChange,
  onMerged,
  onDeactivated,
}: {
  account: Account | null;
  accounts: Account[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMerged: (targetId: string) => void;
  onDeactivated: (accountId: string) => void;
}) {
  const [view, setView] = useState<View>("menu");
  const [direction, setDirection] = useState(1);

  // every time the sheet opens it starts at the menu, however it was closed
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setView("menu");
      setDirection(1);
    }
  }

  const go = (next: View) => {
    setDirection(next === "menu" ? -1 : 1);
    setView(next);
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        {account && (
          <>
            <DrawerHeader className="relative px-6 pt-4 pb-2">
              {view !== "menu" && (
                <button
                  type="button"
                  onClick={() => go("menu")}
                  aria-label="Back"
                  className="absolute top-3 left-4 grid size-10 place-items-center rounded-full bg-muted"
                >
                  <ArrowLeftIcon className="size-5" />
                </button>
              )}
              <DrawerTitle>{titles[view]}</DrawerTitle>
              <DrawerDescription>
                {titleCase(account.accountName)} · {account.currency.code}
              </DrawerDescription>
            </DrawerHeader>

            <div className="relative overflow-hidden">
              <AnimatePresence mode="popLayout" initial={false} custom={direction}>
                <motion.div
                  key={view}
                  custom={direction}
                  variants={{
                    enter: (d: number) => ({ x: d * 60, opacity: 0 }),
                    center: { x: 0, opacity: 1 },
                    exit: (d: number) => ({ x: d * -60, opacity: 0 }),
                  }}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ type: "spring", stiffness: 420, damping: 36 }}
                  className="px-6 pt-3 pb-4"
                >
                  {view === "menu" && (
                    <div className="flex flex-col gap-5">
                      <CardViewPicker />
                      <Menu onPick={go} />
                    </div>
                  )}
                  {view === "rename" && (
                    <RenameView account={account} onDone={() => onOpenChange(false)} />
                  )}
                  {view === "merge" && (
                    <MergeView
                      account={account}
                      accounts={accounts}
                      onDone={(targetId) => {
                        onOpenChange(false);
                        onMerged(targetId);
                      }}
                    />
                  )}
                  {view === "deactivate" && (
                    <DeactivateView
                      account={account}
                      onDone={() => {
                        onOpenChange(false);
                        onDeactivated(account.id);
                      }}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </>
        )}
      </DrawerContent>
    </Drawer>
  );
}

const amountOptions = [
  ["spent", "Spent"],
  ["received", "Received"],
] as const;

const periodOptions = [
  ["today", "Today"],
  ["month", "This month"],
] as const;

/** Which amount the cards show. One choice for all accounts, applied right away. */
function CardViewPicker() {
  const { amount, period } = useCardView();
  return (
    <section aria-labelledby="card-view-heading" className="flex flex-col gap-2">
      <h3 id="card-view-heading" className="px-1 text-xs font-medium text-muted-foreground">
        Show on all account cards
      </h3>
      <Segmented
        label="Amount"
        options={amountOptions}
        value={amount}
        onChange={(next) => setCardView({ amount: next })}
      />
      <Segmented
        label="Period"
        options={periodOptions}
        value={period}
        onChange={(next) => setCardView({ period: next })}
      />
    </section>
  );
}

function Menu({ onPick }: { onPick: (view: View) => void }) {
  const items: { view: View; icon: LucideIcon; label: string; hint: string; danger?: boolean }[] = [
    { view: "rename", icon: PencilLineIcon, label: "Rename", hint: "Change what this account is called" },
    {
      view: "merge",
      icon: GitMergeIcon,
      label: "Merge into another",
      hint: "Move its transactions, then close it",
    },
    {
      view: "deactivate",
      icon: PowerIcon,
      label: "Deactivate",
      hint: "Close it and hide it from your accounts",
      danger: true,
    },
  ];

  return (
    <ul className="flex flex-col gap-2">
      {items.map(({ view, icon: Icon, label, hint, danger }) => (
        <li key={view}>
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => onPick(view)}
            className="flex w-full items-center gap-3 rounded-3xl bg-surface p-3 pr-4 text-left"
          >
            <span
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-full bg-background",
                danger && "text-destructive",
              )}
            >
              <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn("block text-[15px] font-medium", danger && "text-destructive")}>
                {label}
              </span>
              <span className="block truncate text-xs text-muted-foreground">{hint}</span>
            </span>
            <ChevronRightIcon className="size-5 text-muted-foreground" />
          </motion.button>
        </li>
      ))}
    </ul>
  );
}

const renameSchema = z.object({
  accountName: z.string().trim().min(1, "Give it a name").max(255, "That name is too long"),
});

function RenameView({ account, onDone }: { account: Account; onDone: () => void }) {
  const rename = useRenameAccount();
  const form = useForm<z.infer<typeof renameSchema>>({
    resolver: zodResolver(renameSchema),
    defaultValues: { accountName: titleCase(account.accountName) },
  });

  const onSubmit = form.handleSubmit(async ({ accountName }) => {
    if (accountName.toLowerCase() === account.accountName) return onDone();
    try {
      const result = await rename.mutateAsync({ id: account.id, accountName });
      toast.success(`Renamed to ${titleCase(result.account.accountName)}`);
      onDone();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        form.setError("accountName", { message: error.message }, { shouldFocus: true });
      } else {
        form.setError("root", { message: errorMessage(error) });
      }
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Controller
        name="accountName"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="account-name">Account name</FieldLabel>
            <Input
              {...field}
              id="account-name"
              autoFocus
              autoComplete="off"
              aria-invalid={fieldState.invalid}
              className={authInputClass}
            />
            <FieldError errors={[fieldState.error]} />
          </Field>
        )}
      />
      <FormAlert message={form.formState.errors.root?.message} />
      <Button type="submit" size="xl" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting && <Spinner />}
        Save name
      </Button>
    </form>
  );
}

function MergeView({
  account,
  accounts,
  onDone,
}: {
  account: Account;
  accounts: Account[];
  onDone: (targetId: string) => void;
}) {
  const merge = useMergeAccounts();
  const targets = accounts.filter(
    (a) => a.id !== account.id && a.currencyId === account.currencyId,
  );
  const [targetId, setTargetId] = useState<string | null>(null);
  const target = targets.find((t) => t.id === targetId);

  if (targets.length === 0) {
    return (
      <p className="rounded-3xl bg-surface px-5 py-6 text-center text-sm text-muted-foreground">
        You need another active {account.currency.code} account to merge into. Accounts can only
        merge within the same currency.
      </p>
    );
  }

  const confirm = async () => {
    if (!target) return;
    try {
      await merge.mutateAsync({ source: account.id, target: target.id });
      toast.success(`Merged into ${titleCase(target.accountName)}`, {
        description: `Transactions moved, ${titleCase(account.accountName)} closed`,
      });
      onDone(target.id);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Pick where the transactions should go.</p>
      <ul className="flex max-h-56 flex-col gap-2 overflow-y-auto" role="radiogroup">
        {targets.map((t) => {
          const checked = t.id === targetId;
          return (
            <li key={t.id}>
              <button
                type="button"
                role="radio"
                aria-checked={checked}
                aria-label={`${titleCase(t.accountName)}, ${formatMoney(t.spent, t.currency)} spent this month`}
                onClick={() => setTargetId(t.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-3xl border-2 bg-surface p-3 pr-4 text-left transition-colors",
                  checked ? "border-foreground" : "border-transparent",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">
                    {titleCase(t.accountName)}
                  </span>
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {formatMoney(t.spent, t.currency)} spent this month
                  </span>
                </span>
                <span
                  className={cn(
                    "grid size-6 place-items-center rounded-full border-2 transition-colors",
                    checked ? "border-foreground bg-foreground text-background" : "border-muted-foreground/40",
                  )}
                >
                  {checked && <CheckIcon className="size-3.5" strokeWidth={3} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <AnimatePresence initial={false}>
        {target && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="flex gap-2.5 rounded-2xl bg-lime/25 px-4 py-3 text-sm dark:bg-lime/10">
              <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
              <p>
                Every transaction moves to <b>{titleCase(target.accountName)}</b> and{" "}
                <b>{titleCase(account.accountName)}</b> is closed. This can’t be undone.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Button size="xl" disabled={!target || merge.isPending} onClick={() => void confirm()}>
        {merge.isPending && <Spinner />}
        {target ? `Merge into ${titleCase(target.accountName)}` : "Choose an account"}
      </Button>
    </div>
  );
}

function DeactivateView({
  account,
  onDone,
}: {
  account: Account;
  onDone: () => void;
}) {
  const deactivate = useDeactivateAccount();
  const confirm = async () => {
    try {
      await deactivate.mutateAsync(account.id);
      toast.success(`${titleCase(account.accountName)} deactivated`);
      onDone();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-3xl bg-surface px-5 py-5 text-sm text-muted-foreground">
        <b className="text-foreground">{titleCase(account.accountName)}</b> will disappear from
        your accounts, along with its transactions, and you won’t be able to add to it. This can’t
        be undone. To keep the transactions, merge it into another account instead.
      </p>
      <Button
        size="xl"
        className="bg-destructive text-white hover:bg-destructive/90"
        disabled={deactivate.isPending}
        onClick={() => void confirm()}
      >
        {deactivate.isPending && <Spinner />}
        Deactivate account
      </Button>
    </div>
  );
}
