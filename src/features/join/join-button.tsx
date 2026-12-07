"use client";

import { SubmitButton } from "@/components/submit-button";
import { useActionState } from "react";
import { joinTrip, type JoinState } from "./actions";

export function JoinButton({ inviteKey }: { inviteKey: string }) {
  const [state, action] = useActionState<JoinState, FormData>(joinTrip, {});

  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="key" value={inviteKey} />
      <SubmitButton pendingLabel="Joining…">Join this trip</SubmitButton>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
