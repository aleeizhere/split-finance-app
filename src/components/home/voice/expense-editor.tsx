"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { CheckIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { z } from "zod";
import { authInputClass } from "@/components/auth/form-parts";
import { CategoryIcon } from "@/components/home/category-icon";
import { TypeSwitch } from "@/components/home/type-switch";
import { Button } from "@/components/ui/button";
import { DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toLocalInput } from "@/lib/format";
import type { Category, Currency } from "@/lib/types";
import { cn } from "@/lib/utils";
import { lockCard, missingFields, type VoiceCard } from "./voice-card";

const schema = z.object({
  type: z.enum(["DEBIT", "CREDIT"]),
  amount: z
    .string()
    .trim()
    .min(1, "Enter an amount")
    .regex(/^\d+(\.\d{1,2})?$/, "Use a number with up to 2 decimals, like 3.45")
    .refine((value) => Number(value) > 0, "Amount must be more than 0"),
  description: z.string().trim().min(1, "Say what it was").max(100, "Keep it under 100 characters"),
  // "id:<categoryId>" or "new:<name>"
  category: z
    .string()
    .refine((v) => v.startsWith("id:") || v.slice(4).trim().length > 0, "Pick a category or name a new one")
    .refine((v) => v.startsWith("id:") || /^[a-z]/i.test(v.slice(4).trim()), "Start the category with an English letter")
    .refine((v) => v.slice(4).trim().length <= 50, "Keep the category under 50 characters"),
  datetime: z.string().min(1, "Pick a date and time"),
});

type Values = z.infer<typeof schema>;

/**
 * Edit one voice card. With `onlyMissing` (the submit flow) it shows just the
 * fields the card still needs.
 */
export function ExpenseEditor({
  card,
  categories,
  currency,
  onlyMissing,
  onSave,
  onDelete,
}: {
  card: VoiceCard;
  categories: Category[] | undefined;
  currency: Pick<Currency, "symbol">;
  onlyMissing: boolean;
  onSave: (card: VoiceCard) => void;
  onDelete: () => void;
}) {
  const missing = missingFields(card);
  const show = (field: keyof Values) => !onlyMissing || (missing as string[]).includes(field);

  const [customOpen, setCustomOpen] = useState(!card.categoryId);
  const [customName, setCustomName] = useState(card.newCategoryName ?? "");

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: card.type,
      amount: card.amount != null && card.amount > 0 ? String(card.amount) : "",
      description: card.description,
      category: card.categoryId ? `id:${card.categoryId}` : `new:${card.newCategoryName ?? ""}`,
      datetime: toLocalInput(card.datetime),
    },
  });

  const isIncome = useWatch({ control: form.control, name: "type" }) === "CREDIT";

  const onSubmit = form.handleSubmit((values) => {
    const isNew = values.category.startsWith("new:");
    const timeChanged = form.formState.dirtyFields.datetime;
    onSave(
      lockCard({
        ...card,
        type: values.type,
        amount: Number(values.amount),
        description: values.description.trim(),
        categoryId: isNew ? null : values.category.slice(3),
        newCategoryName: isNew ? values.category.slice(4).trim() : null,
        datetime: timeChanged ? new Date(values.datetime).toISOString() : card.datetime,
        datetimeSource: timeChanged ? "explicit_time" : card.datetimeSource,
      }),
    );
  });

  const title = onlyMissing
    ? missing.includes("amount")
      ? "How much was it?"
      : "What was it?"
    : isIncome
      ? "Edit income"
      : "Edit expense";

  return (
    <>
      <DrawerHeader className="px-6 pt-4 pb-2">
        <DrawerTitle>{title}</DrawerTitle>
        <DrawerDescription className="truncate">
          {onlyMissing ? card.description || "Fill this in to save it" : "Change anything the app got wrong"}
        </DrawerDescription>
      </DrawerHeader>

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5 overflow-y-auto px-6 pt-3 pb-4">
        {show("type") && (
          <Controller
            name="type"
            control={form.control}
            render={({ field }) => <TypeSwitch value={field.value} onChange={field.onChange} />}
          />
        )}

        {show("amount") && (
          <Controller
            name="amount"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="voice-amount" className="sr-only">
                  Amount
                </FieldLabel>
                <div className="flex items-baseline justify-center gap-1">
                  <span className="text-2xl font-medium text-muted-foreground">{currency.symbol}</span>
                  <input
                    {...field}
                    id="voice-amount"
                    inputMode="decimal"
                    autoComplete="off"
                    autoFocus={onlyMissing}
                    placeholder="0.00"
                    aria-invalid={fieldState.invalid}
                    style={{ width: `${Math.max(field.value.length, 4)}ch` }}
                    className="min-w-0 bg-transparent text-center text-5xl font-medium tracking-tight tabular-nums outline-none placeholder:text-muted-foreground/40"
                  />
                </div>
                <FieldError errors={[fieldState.error]} className="text-center" />
              </Field>
            )}
          />
        )}

        {show("description") && (
          <Controller
            name="description"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="voice-description">What was it?</FieldLabel>
                <Input
                  {...field}
                  id="voice-description"
                  autoComplete="off"
                  autoFocus={onlyMissing && !missing.includes("amount")}
                  placeholder={isIncome ? "e.g. Received from a friend" : "e.g. Burger from KFC"}
                  aria-invalid={fieldState.invalid}
                  className={authInputClass}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        )}

        {show("category") && (
          <Controller
            name="category"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field>
                <FieldLabel id="voice-category-label" className={cn(fieldState.invalid && "text-destructive")}>
                  Category
                </FieldLabel>
                <div
                  role="radiogroup"
                  aria-labelledby="voice-category-label"
                  className="flex max-h-32 flex-wrap gap-2 overflow-y-auto"
                >
                  {categories?.map((category) => {
                    const checked = !customOpen && field.value === `id:${category.id}`;
                    return (
                      <motion.button
                        key={category.id}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => {
                          setCustomOpen(false);
                          field.onChange(`id:${category.id}`);
                        }}
                        className={cn(
                          "flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors",
                          checked ? "bg-foreground text-background" : "bg-muted",
                        )}
                      >
                        <CategoryIcon categoryKey={category.key} className="size-4" />
                        {category.name}
                      </motion.button>
                    );
                  })}
                  {!customOpen && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        setCustomOpen(true);
                        field.onChange(`new:${customName}`);
                      }}
                      className="flex h-10 items-center gap-1.5 rounded-full border-2 border-dashed border-muted-foreground/30 px-3.5 font-hand text-xl"
                    >
                      <PlusIcon className="size-4" />
                      New
                    </motion.button>
                  )}
                </div>

                <AnimatePresence initial={false}>
                  {customOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="relative pt-1">
                        <Input
                          value={customName}
                          onChange={(event) => {
                            setCustomName(event.target.value);
                            field.onChange(`new:${event.target.value}`);
                          }}
                          aria-label="New category name"
                          aria-invalid={fieldState.invalid}
                          autoComplete="off"
                          placeholder="e.g. Electronics"
                          className={cn(authInputClass, "pr-12")}
                        />
                        {!!categories?.length && (
                          <button
                            type="button"
                            aria-label="Pick an existing category instead"
                            onClick={() => {
                              setCustomOpen(false);
                              field.onChange("new:");
                            }}
                            className="absolute top-1 right-1.5 bottom-0 my-auto grid size-10 place-items-center rounded-xl text-muted-foreground"
                          >
                            <XIcon className="size-4" />
                          </button>
                        )}
                      </div>
                      <p className="pt-1.5 text-xs text-muted-foreground">Created when you submit.</p>
                    </motion.div>
                  )}
                </AnimatePresence>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        )}

        {show("datetime") && (
          <Controller
            name="datetime"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="voice-datetime">
                  When
                  {card.datetimeSource === "default_now" && !form.formState.dirtyFields.datetime && (
                    <span className="font-normal text-muted-foreground"> (not said, so set to now)</span>
                  )}
                </FieldLabel>
                <Input
                  {...field}
                  id="voice-datetime"
                  type="datetime-local"
                  aria-invalid={fieldState.invalid}
                  className={authInputClass}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        )}

        <div className="flex gap-3 pt-1">
          {!onlyMissing && (
            <Button
              type="button"
              variant="destructive"
              size="xl"
              onClick={onDelete}
              aria-label={isIncome ? "Delete this income" : "Delete this expense"}
              className="w-14 shrink-0 px-0"
            >
              <Trash2Icon />
            </Button>
          )}
          <Button type="submit" size="xl" className="flex-1">
            <CheckIcon />
            {onlyMissing ? "Save and continue" : "Save"}
          </Button>
        </div>
      </form>
    </>
  );
}
