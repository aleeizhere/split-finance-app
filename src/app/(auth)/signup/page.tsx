"use client";

import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "motion/react";
import { ArrowRightIcon } from "lucide-react";
import { z } from "zod";
import { FormAlert, PasswordInput, authInputClass } from "@/components/auth/form-parts";
import { CurrencyPicker } from "@/components/currency-picker";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/form-errors";
import { cn } from "@/lib/utils";

// mirrors CreateUserDto on the server
const schema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(100, "Keep it under 100 characters"),
  email: z
    .string()
    .trim()
    .min(1, "Enter your email")
    .max(255, "That email is too long")
    .pipe(z.email("Enter a valid email")),
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .max(72, "Use at most 72 characters"),
  currencyId: z.string().min(1, "Pick your currency"),
});

type Values = z.infer<typeof schema>;

export default function SignupPage() {
  const { signup } = useAuth();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "", currencyId: "" },
  });
  const { isSubmitting, errors } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await signup(values);
      form.reset();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        form.setError("email", { message: error.message }, { shouldFocus: true });
        return;
      }
      form.setError("root", { message: errorMessage(error) });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-1 flex-col">
      <FieldGroup className="gap-5">
        <Controller
          name="name"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="name">Name</FieldLabel>
              <Input
                {...field}
                id="name"
                autoComplete="name"
                autoCapitalize="words"
                placeholder="What should we call you?"
                aria-invalid={fieldState.invalid}
                className={authInputClass}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Controller
          name="email"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input
                {...field}
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="you@example.com"
                aria-invalid={fieldState.invalid}
                className={authInputClass}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Controller
          name="password"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <PasswordInput
                {...field}
                id="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.error ? (
                <FieldError errors={[fieldState.error]} />
              ) : (
                <FieldDescription>8 to 72 characters.</FieldDescription>
              )}
            </Field>
          )}
        />
        <Controller
          name="currencyId"
          control={form.control}
          render={({ field, fieldState }) => (
            // no data-invalid here: it would tint every option red, so only the label turns red
            <Field>
              <FieldLabel
                id="currency-label"
                className={cn(fieldState.invalid && "text-destructive")}
              >
                Currency
              </FieldLabel>
              <CurrencyPicker
                value={field.value}
                onChange={(id) => {
                  field.onChange(id);
                  form.clearErrors("currencyId");
                }}
                labelledBy="currency-label"
              />
              {fieldState.error ? (
                <FieldError errors={[fieldState.error]} />
              ) : (
                <FieldDescription>You can add accounts in other currencies later.</FieldDescription>
              )}
            </Field>
          )}
        />
        <FormAlert message={errors.root?.message} />
      </FieldGroup>

      <div className="mt-auto flex flex-col gap-3 pt-10">
        <motion.div whileTap={{ scale: 0.98 }}>
          <Button type="submit" size="xl" disabled={isSubmitting}>
            {isSubmitting ? <Spinner /> : null}
            {isSubmitting ? "Creating account" : "Create account"}
            {!isSubmitting && <ArrowRightIcon />}
          </Button>
        </motion.div>
        <motion.div whileTap={{ scale: 0.98 }}>
          <Button asChild variant="hand" size="xl" className="text-2xl font-normal">
            <Link href="/login">Have an account? Log in</Link>
          </Button>
        </motion.div>
      </div>
    </form>
  );
}
