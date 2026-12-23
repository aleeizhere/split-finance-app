"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { LogOutIcon, UserRoundIcon } from "lucide-react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/lib/auth";

/** Profile icon in the home header. Opens a sheet with who's signed in and Log out. */
export function ProfileButton() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const onLogout = async () => {
    setLeaving(true);
    try {
      await logout();
    } finally {
      // Next keeps this page's state alive after the redirect to /login
      setLeaving(false);
      setOpen(false);
    }
  };

  return (
    <>
      <motion.button
        type="button"
        whileTap={{ scale: 0.9 }}
        onClick={() => setOpen(true)}
        aria-label="Profile"
        aria-haspopup="dialog"
        className="grid size-11 place-items-center rounded-2xl bg-hero-muted text-hero-foreground"
      >
        <UserRoundIcon className="size-5" />
      </motion.button>

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerHeader className="px-6 pt-4 pb-2">
            <DrawerTitle>{user?.name ?? "Profile"}</DrawerTitle>
            <DrawerDescription>{user?.email}</DrawerDescription>
          </DrawerHeader>
          <div className="px-6 pt-3 pb-4">
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              disabled={leaving}
              onClick={() => void onLogout()}
              className="flex w-full items-center gap-3 rounded-3xl bg-surface p-3 pr-4 text-left font-medium"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-background text-destructive">
                {leaving ? <Spinner className="size-5" /> : <LogOutIcon className="size-5" />}
              </span>
              Log out
            </motion.button>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
