"use client";

import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MailCheck } from "lucide-react";
import { useActionState } from "react";
import { requestPasswordReset, type FormState } from "./actions";

export function ForgotPasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});

  if (state.notice) {
    return (
      <div role="status" className="grid gap-2 rounded-xl bg-primary/10 p-4 text-sm">
        <p className="flex items-center gap-2 font-medium text-primary">
          <MailCheck className="size-4" aria-hidden /> Check your email
        </p>
        <p className="text-foreground">{state.notice}</p>
        <p className="text-muted-foreground">Nothing after a few minutes? Check spam, or try again.</p>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-4" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state.values?.email}
          aria-invalid={Boolean(state.error)}
          aria-describedby={state.error ? "email-error" : undefined}
          required
        />
      </div>
      {state.error && (
        <p id="email-error" role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton pendingLabel="Sending…">Send reset link</SubmitButton>
    </form>
  );
}
