"use client";

import { SubmitButton } from "@/components/submit-button";
import type { ButtonProps } from "@/components/ui/button";
import { Compass } from "lucide-react";
import { useActionState } from "react";
import { startDemo, type FormState } from "./actions";

export function DemoButton(props: Omit<ButtonProps, "type">) {
  const [state, action] = useActionState<FormState, FormData>(startDemo, {});

  return (
    <form action={action} className="grid gap-2">
      <SubmitButton pendingLabel="Packing the demo…" {...props}>
        <Compass aria-hidden /> Try the demo
      </SubmitButton>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
