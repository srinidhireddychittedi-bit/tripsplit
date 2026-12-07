"use client";

import { SubmitButton } from "@/components/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActionState } from "react";
import { openInvitation, type JoinState } from "./actions";

export function CodeForm() {
  const [state, action] = useActionState<JoinState, FormData>(openInvitation, {});

  return (
    <form action={action} className="grid gap-3">
      <Label htmlFor="key">Join code</Label>
      <Input
        id="key"
        name="key"
        autoComplete="off"
        autoCapitalize="characters"
        className="font-mono uppercase tracking-widest"
        required
      />
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton pendingLabel="Checking…">Find trip</SubmitButton>
    </form>
  );
}
