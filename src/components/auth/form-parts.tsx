"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CircleAlertIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Tall, filled inputs like the rows in the design (no outline until focus).
export const authInputClass =
  "h-13 rounded-2xl border-transparent bg-muted px-4 text-base md:text-base focus-visible:border-foreground/30 focus-visible:ring-0 aria-invalid:ring-0";

export function PasswordInput({
  className,
  ...props
}: React.ComponentProps<typeof Input>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOffIcon : EyeIcon;

  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={cn(authInputClass, "pr-13", className)}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-1.5 my-auto grid size-10 place-items-center rounded-xl text-muted-foreground transition-colors hover:text-foreground"
      >
        <Icon className="size-5" />
      </button>
    </div>
  );
}

/** Form-level error from the server, animates in and out. */
export function FormAlert({ message }: { message?: string }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          key="alert"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
          className="overflow-hidden"
        >
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <CircleAlertIcon className="mt-px size-4 shrink-0" />
            <span>{message}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
