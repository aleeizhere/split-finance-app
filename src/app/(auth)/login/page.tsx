"use client";

import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "motion/react";
import { ArrowRightIcon } from "lucide-react";
import { z } from "zod";
import { FormAlert, PasswordInput, authInputClass } from "@/components/auth/form-parts";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/lib/auth";
import { errorMessage } from "@/lib/form-errors";

const schema = z.object({
  email: z.string().trim().min(1, "Enter your email").pipe(z.email("Enter a valid email")),
  password: z
    .string()
    .min(1, "Enter your password")
    .min(8, "Your password has at least 8 characters"),
});

type Values = z.infer<typeof schema>;

export default function LoginPage() {
  const { login } = useAuth();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });
  const { isSubmitting, errors } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await login(values);
      form.reset();
      // AuthGate sends the now signed-in user to "/"
    } catch (error) {
      form.setError("root", { message: errorMessage(error) });
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-1 flex-col">
      <FieldGroup className="gap-5">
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
                autoComplete="current-password"
                placeholder="Your password"
                aria-invalid={fieldState.invalid}
              />
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <FormAlert message={errors.root?.message} />
      </FieldGroup>

      <div className="mt-auto flex flex-col gap-3 pt-10">
        <motion.div whileTap={{ scale: 0.98 }}>
          <Button type="submit" size="xl" disabled={isSubmitting}>
            {isSubmitting ? <Spinner /> : null}
            {isSubmitting ? "Logging in" : "Log in"}
            {!isSubmitting && <ArrowRightIcon />}
          </Button>
        </motion.div>
        <motion.div whileTap={{ scale: 0.98 }}>
          <Button asChild variant="hand" size="xl" className="text-2xl font-normal">
            <Link href="/signup">New here? Create an account</Link>
          </Button>
        </motion.div>
      </div>
    </form>
  );
}
