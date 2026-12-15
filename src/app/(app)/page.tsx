"use client";

import { motion } from "motion/react";
import { LogOutIcon } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/lib/auth";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}

// Placeholder home: proves the session works. Accounts and transactions come next.
export default function HomePage() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <div className="flex flex-1 flex-col bg-hero">
      <header className="px-6 pt-safe pb-8">
        <div className="flex items-center justify-between pt-6">
          <Avatar className="size-12 ring-2 ring-lime">
            <AvatarFallback className="bg-lime font-semibold text-lime-foreground">
              {initials(user.name)}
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
          className="pt-8"
        >
          <h1 className="text-[2.25rem] leading-[1.05] font-medium tracking-tight text-hero-foreground">
            Welcome back,
          </h1>
          <p className="text-[2.25rem] leading-[1.05] font-medium tracking-tight text-lime">
            {user.name}
          </p>
        </motion.div>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center rounded-t-[2rem] bg-card px-6 pb-safe text-center">
        <p className="font-hand text-2xl">Accounts land here next.</p>
        <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
      </main>
    </div>
  );
}
