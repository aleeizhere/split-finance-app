"use client";

import { motion } from "motion/react";
import { AudioWaveformIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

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
