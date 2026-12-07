"use client";

import { Button, type ButtonProps } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { startTransition, useActionState } from "react";

export type ActionState = { error?: string; message?: string };

/**
 * A form bound to a Server Action, with pending, error and success states.
 * Submitting through a transition keeps what was typed when the action fails.
 */
export function ActionForm({
  action,
  hidden = {},
  submitLabel,
  pendingLabel,
  variant,
  size,
  children,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  hidden?: Record<string, string | number>;
  submitLabel: string;
  pendingLabel: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  children?: React.ReactNode;
}) {
  const [state, run, pending] = useActionState(action, {});

  return (
    <form
      action={run}
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(() => run(form));
      }}
      className="grid gap-3"
    >
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      {state.message && (
        <p role="status" className="text-sm text-primary">
          {state.message}
        </p>
      )}
      <Button type="submit" variant={variant} size={size} disabled={pending}>
        {pending ? (
          <>
            <Loader2 className="animate-spin" aria-hidden /> {pendingLabel}
          </>
        ) : (
          submitLabel
        )}
      </Button>
    </form>
  );
}
