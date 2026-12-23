"use client";

import { useCallback, useState } from "react";
import { LogoHorizontal } from "@/components/brand/logo";
import { AccountActionsDrawer } from "@/components/home/account-actions-drawer";
import { AccountCarousel } from "@/components/home/account-carousel";
import { AddExpenseBar } from "@/components/home/add-expense";
import { EditTransactionDrawer } from "@/components/home/edit-transaction-drawer";
import { ManualExpenseDrawer } from "@/components/home/manual-expense-drawer";
import { NewAccountDrawer } from "@/components/home/new-account-drawer";
import { ProfileButton } from "@/components/home/profile-button";
import { TransactionList } from "@/components/home/transaction-list";
import { VoiceExpenseDrawer } from "@/components/home/voice/voice-expense-drawer";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAccounts } from "@/lib/queries";
import type { Account, Transaction } from "@/lib/types";

const NO_ACCOUNTS: Account[] = [];

export default function HomePage() {
  const accountsQuery = useAccounts();
  const accounts = accountsQuery.data ?? NO_ACCOUNTS;

  const [selected, setSelected] = useState(0);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [managing, setManaging] = useState<Account | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  // the last slide is "New account", so `selected` can point past the list
  const account: Account | undefined = accounts[selected];
  const clearFocus = useCallback(() => setFocusId(null), []);

  const openManage = useCallback((a: Account) => {
    setManaging(a);
    setManageOpen(true);
  }, []);

  const onDeactivated = (id: string) => {
    const index = accounts.findIndex((a) => a.id === id);
    const neighbour = accounts[index - 1] ?? accounts[index + 1];
    if (neighbour) setFocusId(neighbour.id);
  };

  return (
    <div className="flex flex-1 flex-col bg-background">
      {/* one metallic surface behind the header and the top half of the cards */}
      <div className="bg-metal">
        <header className="px-6 pt-safe pb-10">
          <div className="flex items-center justify-between pt-6">
            <LogoHorizontal />
            <div className="flex gap-2">
              <ThemeToggle />
              <ProfileButton />
            </div>
          </div>
          <h1 className="sr-only">Your accounts</h1>
        </header>

        <AccountCarousel
          accounts={accounts}
          loading={accountsQuery.isPending}
          selected={selected}
          onSelectedChange={setSelected}
          focusId={focusId}
          onFocused={clearFocus}
          onManage={openManage}
          onNew={() => setNewOpen(true)}
        />
      </div>

      <main className="flex flex-col px-6 pt-6">
        {!accountsQuery.isPending && (
          <TransactionList
            account={account}
            onNewAccount={() => setNewOpen(true)}
            onEdit={(transaction) => {
              setEditing(transaction);
              setEditOpen(true);
            }}
          />
        )}
      </main>

      {/* with the "New account" card selected there's nowhere to add to yet */}
      <AddExpenseBar
        onManual={() => (account ? setManualOpen(true) : setNewOpen(true))}
        onVoice={() => (account ? setVoiceOpen(true) : setNewOpen(true))}
      />

      <AccountActionsDrawer
        account={managing}
        accounts={accounts}
        open={manageOpen}
        onOpenChange={setManageOpen}
        onMerged={setFocusId}
        onDeactivated={onDeactivated}
      />
      <NewAccountDrawer
        open={newOpen}
        onOpenChange={setNewOpen}
        onCreated={setFocusId}
      />
      <ManualExpenseDrawer
        account={account}
        open={manualOpen}
        onOpenChange={setManualOpen}
      />
      <EditTransactionDrawer
        account={account}
        transaction={editing}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
      <VoiceExpenseDrawer
        account={account}
        open={voiceOpen}
        onOpenChange={setVoiceOpen}
      />
    </div>
  );
}
