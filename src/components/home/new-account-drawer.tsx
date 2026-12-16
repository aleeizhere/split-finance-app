"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "motion/react";
import { toast } from "sonner";
import { z } from "zod";
import { FormAlert, authInputClass } from "@/components/auth/form-parts";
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
import { ApiError } from "@/lib/api";
import { titleCase } from "@/lib/format";
import { errorMessage } from "@/lib/form-errors";
import { useCreateAccount, useCurrencies } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { CurrencyFlag } from "@/components/ui/currency-flag";

// mirrors CreateAccountDto on the server
const schema = z.object({
  accountName: z.string().trim().min(1, "Give it a name").max(255, "That name is too long"),
  startingBalance: z
    .string()
    .trim()
    .min(1, "Enter the current balance (0 is fine)")
    .regex(/^\d+(\.\d{1,2})?$/, "Use a number with up to 2 decimals, like 1250.50"),
  currencyId: z.string().min(1, "Pick a currency"),
});

type Values = z.infer<typeof schema>;

export function NewAccountDrawer({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (accountId: string) => void;
}) {
  const currencies = useCurrencies();
  const create = useCreateAccount();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { accountName: "", startingBalance: "", currencyId: "" },
  });

  // default to USD (or the first currency) once the list arrives
  useEffect(() => {
    if (!currencies.data?.length || form.getValues("currencyId")) return;
    const preferred = currencies.data.find((c) => c.code === "USD") ?? currencies.data[0];
    form.setValue("currencyId", preferred.id);
  }, [currencies.data, form]);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const account = await create.mutateAsync({
        accountName: values.accountName,
        startingBalance: Number(values.startingBalance),
        currencyId: values.currencyId,
      });
      toast.success(`${titleCase(account.accountName)} is ready`);
      form.reset({ accountName: "", startingBalance: "", currencyId: values.currencyId });
      onOpenChange(false);
      onCreated(account.id);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        form.setError("accountName", { message: error.message }, { shouldFocus: true });
      } else {
        form.setError("root", { message: errorMessage(error) });
      }
    }
  });

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerHeader className="px-6 pt-4 pb-2">
          <DrawerTitle>New account</DrawerTitle>
          <DrawerDescription>A bank, a wallet, or the cash in your pocket.</DrawerDescription>
        </DrawerHeader>

        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5 overflow-y-auto px-6 pt-3 pb-4">
          <Controller
            name="accountName"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="new-account-name">Name</FieldLabel>
                <Input
                  {...field}
                  id="new-account-name"
                  autoComplete="off"
                  placeholder="e.g. Chase Debit"
                  aria-invalid={fieldState.invalid}
                  className={authInputClass}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          <Controller
            name="currencyId"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel id="currency-label">Currency</FieldLabel>
                {currencies.isPending ? (
                  <div className="grid grid-cols-3 gap-2">
                    {Array.from({ length: 6 }, (_, i) => (
                      <Skeleton key={i} className="h-14 rounded-2xl" />
                    ))}
                  </div>
                ) : (
                  <div role="radiogroup" aria-labelledby="currency-label" className="grid grid-cols-3 gap-2">
                    {currencies.data?.map((currency) => {
                      const checked = field.value === currency.id;
                      return (
                        <motion.button
                          key={currency.id}
                          type="button"
                          role="radio"
                          aria-checked={checked}
                          title={currency.name}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => field.onChange(currency.id)}
                          className={cn(
                            "flex h-14 flex-col items-center justify-center rounded-2xl border-2 transition-colors",
                            checked
                              ? "border-foreground bg-foreground text-background"
                              : "border-transparent bg-muted",
                          )}
                        >
                          <span className="flex items-center gap-1.5 text-sm font-semibold">
                            <CurrencyFlag code={currency.code} />
                            {currency.code}
                          </span>
                          <span className="text-xs opacity-60">{currency.symbol}</span>
                        </motion.button>
                      );
                    })}
                  </div>
                )}
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          <Controller
            name="startingBalance"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="starting-balance">Current balance</FieldLabel>
                <Input
                  {...field}
                  id="starting-balance"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  aria-invalid={fieldState.invalid}
                  className={cn(authInputClass, "tabular-nums")}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />

          <FormAlert message={form.formState.errors.root?.message} />

          <Button type="submit" size="xl" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting && <Spinner />}
            Create account
          </Button>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
