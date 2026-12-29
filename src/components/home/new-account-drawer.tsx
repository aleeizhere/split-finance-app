"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";
import { FormAlert, authInputClass } from "@/components/auth/form-parts";
import { CurrencyPicker } from "@/components/currency-picker";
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
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api";
import { titleCase } from "@/lib/format";
import { errorMessage } from "@/lib/form-errors";
import { useCreateAccount, useCurrencies } from "@/lib/queries";

// mirrors CreateAccountDto on the server
const schema = z.object({
  accountName: z.string().trim().min(1, "Give it a name").max(255, "That name is too long"),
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
    defaultValues: { accountName: "", currencyId: "" },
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
        currencyId: values.currencyId,
      });
      toast.success(`${titleCase(account.accountName)} is ready`);
      form.reset({ accountName: "", currencyId: values.currencyId });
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
                <CurrencyPicker
                  value={field.value}
                  onChange={field.onChange}
                  labelledBy="currency-label"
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
