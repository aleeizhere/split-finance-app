"use client";

import { forwardRef } from "react";
import { motion } from "motion/react";
import { ClockIcon, SparklesIcon } from "lucide-react";
import { CategoryIcon } from "@/components/home/category-icon";
import { dayLabel, formatMoney, timeLabel } from "@/lib/format";
import type { Category, Currency } from "@/lib/types";
import { cn } from "@/lib/utils";
import { categoryKeyOf, categoryLabel, missingFields, type VoiceCard } from "./voice-card";

function whenLabel(card: VoiceCard) {
  if (card.datetimeSource === "explicit_date") return dayLabel(card.datetime);
  return `${dayLabel(card.datetime)}, ${timeLabel(card.datetime)}`;
}

/**
 * One floating expense or income card in the voice session.
 * Draft: dimmed, still being spoken. Incomplete: missing fields called out.
 */
export const ExpenseCard = forwardRef<
  HTMLButtonElement,
  {
    card: VoiceCard;
    categories: Category[] | undefined;
    currency: Pick<Currency, "symbol">;
    onEdit?: () => void;
  }
>(function ExpenseCard({ card, categories, currency, onEdit }, ref) {
  const missing = card.status === "draft" ? [] : missingFields(card);
  const isNew = !card.categoryId;
  const draft = card.status === "draft";
  const income = card.type === "CREDIT";

  return (
    <motion.button
      ref={ref}
      type="button"
      layout
      disabled={!onEdit}
      onClick={onEdit}
      initial={{ opacity: 0, y: 28, scale: 0.92, filter: "blur(6px)" }}
      animate={{ opacity: draft ? 0.6 : 1, y: 0, scale: 1, filter: "blur(0px)" }}
      exit={{ opacity: 0, scale: 0.9, x: -40, transition: { duration: 0.2 } }}
      whileTap={onEdit ? { scale: 0.97 } : undefined}
      transition={{ type: "spring", stiffness: 380, damping: 30 }}
      aria-label={onEdit ? `Edit ${card.description || (income ? "income" : "expense")}` : undefined}
      className={cn(
        "flex w-full items-center gap-3 rounded-3xl border bg-card p-3.5 text-left shadow-[0_8px_24px_-12px_rgb(0_0_0/0.25)]",
        missing.length ? "border-destructive/40" : "border-border",
        !onEdit && "cursor-default",
      )}
    >
      <span
        className={cn(
          "grid size-12 shrink-0 place-items-center rounded-2xl",
          isNew ? "band [--band:var(--lime)] text-lime-foreground" : "bg-muted",
        )}
      >
        <CategoryIcon categoryKey={categoryKeyOf(card, categories)} className="size-5" />
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-1">
        {card.description.trim() ? (
          <span className="truncate font-semibold">{card.description}</span>
        ) : (
          <span className="w-fit rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
            What was it?
          </span>
        )}
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1",
              isNew && "rounded-full bg-lime/30 px-1.5 font-medium text-foreground dark:bg-lime/15 dark:text-lime",
            )}
          >
            {isNew && <SparklesIcon className="size-3" />}
            {categoryLabel(card, categories)}
          </span>
          <span aria-hidden>·</span>
          <span className="inline-flex min-w-0 items-center gap-1 truncate">
            {card.datetimeSource === "default_now" && (
              <ClockIcon className="size-3 shrink-0" aria-label="Time not spoken, set to now" />
            )}
            <span className="truncate">{whenLabel(card)}</span>
          </span>
        </span>
      </span>

      <span className="shrink-0 text-right">
        {card.amount != null && card.amount > 0 ? (
          <span className={cn("font-semibold tabular-nums", income && "text-success")}>
            {income && "+"}
            {formatMoney(card.amount, currency)}
          </span>
        ) : draft ? (
          <span className="text-muted-foreground">…</span>
        ) : (
          <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive">
            Amount?
          </span>
        )}
        {draft && (
          <span className="mt-1 flex items-center justify-end gap-1 text-[0.7rem] text-muted-foreground">
            <motion.span
              className="size-1.5 rounded-full bg-foreground"
              animate={{ opacity: [1, 0.2, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
            />
            hearing
          </span>
        )}
      </span>
    </motion.button>
  );
});
