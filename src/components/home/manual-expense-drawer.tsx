"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { CheckIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { FormAlert, authInputClass } from "@/components/auth/form-parts";
import { CategoryIcon } from "@/components/home/category-icon";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { formatMoney, titleCase, toLocalInput } from "@/lib/format";
import { errorMessage } from "@/lib/form-errors";
import { useCategories, useCreateTransaction, useUpdateTransaction } from "@/lib/queries";
import type { Account, Transaction, TransactionType } from "@/lib/types";
import { cn } from "@/lib/utils";

/** "food bills" -> "FOOD_BILLS", the key format the server expects. */
function toCategoryKey(name: string) {
  return name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

// mirrors CreateTransactionDto on the server
const schema = z.object({
  type: z.enum(["DEBIT", "CREDIT"]),
  amount: z
    .string()
    .trim()
    .min(1, "Enter an amount")
    .regex(/^\d+(\.\d{1,2})?$/, "Use a number with up to 2 decimals, like 3.45")
    .refine((value) => Number(value) > 0, "Amount must be more than 0"),
  categoryKey: z
    .string()
    .min(1, "Pick a category or make a new one")
    .max(50, "Keep the category under 50 characters")
    .regex(/^[A-Z][A-Z0-9_]*$/, "A category name has to start with a letter"),
  description: z.string().trim().max(100, "Keep the note under 100 characters"),
  datetime: z.string().min(1, "Pick a date and time"),
});

type Values = z.infer<typeof schema>;

function emptyValues(): Values {
  return { type: "DEBIT", amount: "", categoryKey: "", description: "", datetime: toLocalInput() };
}

function valuesOf(transaction: Transaction): Values {
  return {
    type: transaction.type,
    // "12.5" from the server reads as 12.50, whole amounts stay "50"
    amount: Number(transaction.amount).toFixed(2).replace(/\.00$/, ""),
    categoryKey: transaction.category.key ?? "",
    description: transaction.description ?? "",
    datetime: toLocalInput(transaction.time),
  };
}

/** Type an expense (or income) in by hand. */
export function ManualExpenseDrawer({
  account,
  open,
  onOpenChange,
}: {
  account: Account | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  // a fresh form each time the sheet opens (but not while it animates closed)
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSession((n) => n + 1);
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        {account && (
          <ExpenseForm key={`${account.id}-${session}`} account={account} onDone={() => onOpenChange(false)} />
        )}
      </DrawerContent>
    </Drawer>
  );
}

/** Adds a transaction, or edits the one it's given. */
export function ExpenseForm({
  account,
  transaction,
  onDone,
  onDelete,
}: {
  account: Account;
  transaction?: Transaction;
  onDone: () => void;
  onDelete?: () => void;
}) {
  const categories = useCategories();
  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const [customOpen, setCustomOpen] = useState(false);
  const [customName, setCustomName] = useState("");

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: transaction ? valuesOf(transaction) : emptyValues(),
  });
  const type = useWatch({ control: form.control, name: "type" });
  const isIncome = type === "CREDIT";
  // read while rendering: react-hook-form only tracks dirty fields that a render uses
  const timeChanged = !!form.formState.dirtyFields.datetime;

  // nothing to pick from yet: go straight to typing a category
  const showCustom = customOpen || categories.data?.length === 0;

  // when editing, the current category comes first so it's never scrolled out of view
  const currentKey = transaction?.category.key;
  const sorted = categories.data?.toSorted(
    (a, b) => Number(b.key === currentKey) - Number(a.key === currentKey),
  );

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const amount = Number(values.amount);
      const { type, categoryKey, description } = values;
      // the input has no seconds, so an untouched time isn't sent at all
      const time = timeChanged ? new Date(values.datetime).toISOString() : undefined;
      if (transaction) {
        await update.mutateAsync({
          id: transaction.id,
          amount,
          type,
          categoryKey,
          description,
          time,
        });
        toast.success("Transaction updated");
        onDone();
        return;
      }
      await create.mutateAsync({
        accountId: account.id,
        amount,
        type,
        categoryKey,
        description: description || undefined,
        time,
      });
      toast.success(
        `${formatMoney(amount, account.currency)} ${isIncome ? "added to" : "spent from"} ${titleCase(account.accountName)}`,
      );
      onDone();
    } catch (error) {
      // e.g. "Insufficient balance: available USD 12.00, requested USD 30.00"
      form.setError("root", { message: errorMessage(error) });
    }
  });

  return (
    <>
      <DrawerHeader className="px-6 pt-4 pb-2">
        <DrawerTitle>
          {transaction ? "Edit transaction" : isIncome ? "Add income" : "Add an expense"}
        </DrawerTitle>
        <DrawerDescription>
          {isIncome ? "Into" : "From"} {titleCase(account.accountName)} ·{" "}
          {formatMoney(account.currentBalance, account.currency)} available
        </DrawerDescription>
      </DrawerHeader>

      {/* when the sheet is full the form scrolls; without shrink-0 the error alert gets squashed instead */}
      <form
        onSubmit={onSubmit}
        noValidate
        className="flex flex-col gap-5 overflow-y-auto px-6 pt-3 pb-4 *:shrink-0"
      >
        {/* expense / income switch */}
        <Controller
          name="type"
          control={form.control}
          render={({ field }) => (
            <div role="radiogroup" aria-label="Type" className="grid grid-cols-2 rounded-full bg-muted p-1">
              {(
                [
                  ["DEBIT", "Expense"],
                  ["CREDIT", "Income"],
                ] as [TransactionType, string][]
              ).map(([value, label]) => {
                const checked = field.value === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => field.onChange(value)}
                    className="relative h-10 rounded-full text-sm font-semibold"
                  >
                    {checked && (
                      <motion.span
                        layoutId="expense-type-pill"
                        className="absolute inset-0 rounded-full bg-background shadow-sm"
                        transition={{ type: "spring", stiffness: 500, damping: 38 }}
                      />
                    )}
                    <span className={cn("relative", !checked && "text-muted-foreground")}>{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        />

        <Controller
          name="amount"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="expense-amount" className="sr-only">
                Amount
              </FieldLabel>
              <div className="flex items-baseline justify-center gap-1">
                <span className="text-2xl font-medium text-muted-foreground">
                  {account.currency.symbol}
                </span>
                <input
                  {...field}
                  id="expense-amount"
                  inputMode="decimal"
                  autoComplete="off"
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

        <Controller
          name="categoryKey"
          control={form.control}
          render={({ field, fieldState }) => (
            // no data-invalid here: it would tint every chip red, so only the label turns red
            <Field>
              <FieldLabel id="category-label" className={cn(fieldState.invalid && "text-destructive")}>
                Category
              </FieldLabel>
              {categories.isPending ? (
                <div className="flex flex-wrap gap-2">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Skeleton key={i} className="h-10 w-24 rounded-full" />
                  ))}
                </div>
              ) : (
                <div
                  role="radiogroup"
                  aria-labelledby="category-label"
                  className="flex max-h-32 flex-wrap gap-2 overflow-y-auto"
                >
                  {sorted?.map((category) => {
                    const checked = !showCustom && field.value === category.key;
                    return (
                      <motion.button
                        key={category.id}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => {
                          setCustomOpen(false);
                          field.onChange(category.key);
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
                  {!showCustom && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        setCustomOpen(true);
                        field.onChange(toCategoryKey(customName));
                      }}
                      className="flex h-10 items-center gap-1.5 rounded-full border-2 border-dashed border-muted-foreground/30 px-3.5 font-hand text-xl"
                    >
                      <PlusIcon className="size-4" />
                      New
                    </motion.button>
                  )}
                </div>
              )}

              <AnimatePresence initial={false}>
                {showCustom && (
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
                          field.onChange(toCategoryKey(event.target.value));
                        }}
                        aria-label="New category name"
                        aria-invalid={fieldState.invalid}
                        autoComplete="off"
                        placeholder="e.g. Groceries"
                        className={cn(authInputClass, "pr-12")}
                      />
                      {categories.data && categories.data.length > 0 && (
                        <button
                          type="button"
                          aria-label="Pick an existing category instead"
                          onClick={() => {
                            setCustomOpen(false);
                            field.onChange("");
                          }}
                          className="absolute top-1 right-1.5 bottom-0 my-auto grid size-10 place-items-center rounded-xl text-muted-foreground"
                        >
                          <XIcon className="size-4" />
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Controller
          name="description"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="expense-note">
                Note <span className="font-normal text-muted-foreground">(optional)</span>
              </FieldLabel>
              <Input
                {...field}
                id="expense-note"
                autoComplete="off"
                placeholder={isIncome ? "e.g. Client payment" : "e.g. Groceries at Trader Joe’s"}
                aria-invalid={fieldState.invalid}
                className={authInputClass}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Controller
          name="datetime"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="expense-datetime">When</FieldLabel>
              <Input
                {...field}
                id="expense-datetime"
                type="datetime-local"
                aria-invalid={fieldState.invalid}
                className={authInputClass}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <FormAlert message={form.formState.errors.root?.message} />

        <Button type="submit" size="xl" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : transaction ? <CheckIcon /> : <PlusIcon />}
          {transaction ? "Save changes" : isIncome ? "Add income" : "Add expense"}
        </Button>
        {onDelete && (
          <Button
            type="button"
            variant="destructive"
            size="xl"
            className="-mt-2"
            disabled={form.formState.isSubmitting}
            onClick={onDelete}
          >
            <Trash2Icon /> Delete
          </Button>
        )}
      </form>
    </>
  );
}
