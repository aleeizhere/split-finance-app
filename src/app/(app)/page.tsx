"use client";

import { useCallback, useState } from "react";
import { motion } from "motion/react";
import { LogOutIcon } from "lucide-react";
import { AccountActionsDrawer } from "@/components/home/account-actions-drawer";
import { AccountCarousel } from "@/components/home/account-carousel";
import { AddExpenseBar } from "@/components/home/add-expense";
import { ManualExpenseDrawer } from "@/components/home/manual-expense-drawer";
import { NewAccountDrawer } from "@/components/home/new-account-drawer";
import { TransactionList } from "@/components/home/transaction-list";
import { VoiceExpenseDrawer } from "@/components/home/voice/voice-expense-drawer";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/lib/auth";
import { initials } from "@/lib/format";
import { useAccounts } from "@/lib/queries";
import type { Account } from "@/lib/types";

const NO_ACCOUNTS: Account[] = [];

export default function HomePage() {
  const { user, logout } = useAuth();
  const accountsQuery = useAccounts();
  const accounts = accountsQuery.data ?? NO_ACCOUNTS;

  const [selected, setSelected] = useState(0);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [managing, setManaging] = useState<Account | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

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
        <header className="px-6 pt-safe pb-6">
          <div className="flex items-center justify-between pt-6">
            <Avatar className="size-12 ring-2 ring-lime">
              <AvatarFallback className="bg-lime font-semibold text-lime-foreground">
                {user ? initials(user.name) : ""}
              </AvatarFallback>
            </Avatar>
            <div className="flex gap-2">
              <ThemeToggle />
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => void logout()}
                aria-label="Log out"
                className="grid size-11 place-items-center rounded-2xl bg-hero-muted text-hero-foreground"
              >
                <LogOutIcon className="size-5" />
              </motion.button>
            </div>
          </div>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 28 }}
            className="pt-6"
          >
            <h1 className="text-[2rem] leading-[1.05] font-medium tracking-tight text-hero-foreground">
              Welcome back,
            </h1>
            <p className="font-hand truncate text-[3rem] leading-[1.1] font-medium tracking-tight text-lime">
              {user?.name}
            </p>
          </motion.div>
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
      <VoiceExpenseDrawer
        account={account}
        open={voiceOpen}
        onOpenChange={setVoiceOpen}
      />
    </div>
  );
}
