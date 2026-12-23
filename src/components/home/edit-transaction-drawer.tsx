"use client";

import { useState } from "react";
import { ArrowLeftIcon } from "lucide-react";
import { toast } from "sonner";
import { FormAlert } from "@/components/auth/form-parts";
import { ExpenseForm } from "@/components/home/manual-expense-drawer";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { formatMoney, titleCase } from "@/lib/format";
import { errorMessage } from "@/lib/form-errors";
import { useDeleteTransaction } from "@/lib/queries";
import type { Account, Transaction } from "@/lib/types";

/** Opens when a transaction is tapped: change it, or delete it after a confirm step. */
export function EditTransactionDrawer({
  account,
  transaction,
  open,
  onOpenChange,
}: {
  account: Account | undefined;
  transaction: Transaction | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [confirming, setConfirming] = useState(false);

  // every opening starts with a fresh form (but not while it animates closed)
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setSession((n) => n + 1);
      setConfirming(false);
    }
  }

  const close = () => onOpenChange(false);

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        {account &&
          transaction &&
          (confirming ? (
            <ConfirmDelete
              account={account}
              transaction={transaction}
              onBack={() => setConfirming(false)}
              onDone={close}
            />
          ) : (
            <ExpenseForm
              key={session}
              account={account}
              transaction={transaction}
              onDone={close}
              onDelete={() => setConfirming(true)}
            />
          ))}
      </DrawerContent>
    </Drawer>
  );
}

function ConfirmDelete({
  account,
  transaction,
  onBack,
  onDone,
}: {
  account: Account;
  transaction: Transaction;
  onBack: () => void;
  onDone: () => void;
}) {
  const remove = useDeleteTransaction();
  const amount = formatMoney(transaction.amount, account.currency);
  const isIncome = transaction.type === "CREDIT";

  const confirm = async () => {
    try {
      await remove.mutateAsync(transaction.id);
      toast.success("Transaction deleted");
      onDone();
    } catch {
      // shown in the alert below
    }
  };

  return (
    <>
      <DrawerHeader className="relative px-6 pt-4 pb-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="absolute top-3 left-4 grid size-10 place-items-center rounded-full bg-muted"
        >
          <ArrowLeftIcon className="size-5" />
        </button>
        <DrawerTitle>Delete transaction</DrawerTitle>
        <DrawerDescription className="truncate">
          {transaction.description || transaction.category.name} · {amount}
        </DrawerDescription>
      </DrawerHeader>
      <div className="flex flex-col gap-4 px-6 pt-3 pb-4">
        <p className="rounded-3xl bg-surface px-5 py-5 text-sm text-muted-foreground">
          <b className="text-foreground">{amount}</b>{" "}
          {isIncome ? "will be taken out of" : "will go back into"}{" "}
          <b className="text-foreground">{titleCase(account.accountName)}</b>. This can’t be undone.
        </p>
        <FormAlert message={remove.error ? errorMessage(remove.error) : undefined} />
        <Button
          size="xl"
          className="bg-destructive text-white hover:bg-destructive/90"
          disabled={remove.isPending}
          onClick={() => void confirm()}
        >
          {remove.isPending && <Spinner />}
          Delete transaction
        </Button>
      </div>
    </>
  );
}
