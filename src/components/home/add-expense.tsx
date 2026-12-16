"use client";

import { motion } from "motion/react";
import { AudioWaveformIcon, MicIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { titleCase } from "@/lib/format";
import type { Account } from "@/lib/types";

/**
 * Bottom bar pinned to the home screen: a wide "Add an expense" button for
 * typing it in, and a round voice button next to it.
 */
export function AddExpenseBar({
  onManual,
  onVoice,
}: {
  onManual: () => void;
  onVoice: () => void;
}) {
  return (
    <div className="pointer-events-none sticky bottom-0 z-20 mt-auto bg-linear-to-t from-background from-60% to-transparent px-6 pt-8 pb-safe">
      <motion.div
        className="pointer-events-auto flex items-center gap-3"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{
          type: "spring",
          stiffness: 300,
          damping: 28,
          delay: 0.15,
        }}
      >
        <motion.div className="flex-1" whileTap={{ scale: 0.97 }}>
          {/* Cookie ships one weight, so a thin stroke thickens it instead of faux bold */}
          <Button
            size="xl"
            onClick={onManual}
            className="h-16 bg-foreground font-hand text-2xl font-normal text-background shadow-lg hover:bg-foreground/90 [-webkit-text-stroke:0.6px_currentColor]"
          >
            <PlusIcon className="size-5" />
            Add an expense
          </Button>
        </motion.div>
        <motion.button
          type="button"
          onClick={onVoice}
          aria-label="Add an expense by voice"
          whileTap={{ scale: 0.9 }}
          className="grid size-16 shrink-0 place-items-center rounded-full bg-lime text-lime-foreground shadow-lg"
        >
          <AudioWaveformIcon className="size-7" strokeWidth={2.25} />
        </motion.button>
      </motion.div>
    </div>
  );
}

/** Placeholder until the voice flow is built. */
export function VoiceExpenseDrawer({
  account,
  open,
  onOpenChange,
}: {
  account: Account | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="px-6 pt-4">
          <DrawerTitle>Say it</DrawerTitle>
          <DrawerDescription>
            {account
              ? `To ${titleCase(account.accountName)}`
              : "Pick an account first"}
          </DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col items-center px-6 pt-4 pb-8 text-center">
          <div className="relative grid size-28 place-items-center">
            <motion.span
              aria-hidden
              className="absolute inset-0 rounded-full bg-lime/40"
              animate={{ scale: [1, 1.25, 1], opacity: [0.6, 0, 0.6] }}
              transition={{
                duration: 2.2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
            <span className="relative grid size-24 place-items-center rounded-full bg-lime text-lime-foreground">
              <MicIcon className="size-10" />
            </span>
          </div>
          <p className="mt-6 font-hand text-3xl">
            Voice capture is coming next
          </p>
          <p className="mt-1 max-w-64 text-sm text-muted-foreground">
            You’ll hold to talk, e.g. “3.45 dollars on Chase, I bought some
            groceries”.
          </p>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
