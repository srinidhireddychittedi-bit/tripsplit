"use client";

import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DestinationPreview } from "@/features/map/destination-preview";
import { useState } from "react";
import { createTrip } from "./actions";
import { CURRENCIES, TIME_ZONES } from "./schema";

const SELECT = "h-9 w-full rounded-md border border-input bg-background px-2 text-base md:text-sm";

function Field({
  name,
  label,
  ...props
}: React.ComponentProps<typeof Input> & { name: string; label: string }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} required {...props} />
    </div>
  );
}

export function NewTripForm() {
  const [typed, setTyped] = useState({ origin: "", destination: "" });
  // Looked up only once a name is finished, never on each keystroke.
  const [places, setPlaces] = useState({ origin: "", destination: "" });

  const place = (field: "origin" | "destination") => ({
    value: typed[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setTyped({ ...typed, [field]: e.target.value }),
    onBlur: () => setPlaces((p) => ({ ...p, [field]: typed[field].trim() })),
  });
  const pick = (field: "origin" | "destination", name: string) => {
    setTyped((t) => ({ ...t, [field]: name }));
    setPlaces((p) => ({ ...p, [field]: name }));
  };

  return (
    <ActionForm action={createTrip} submitLabel="Create trip" pendingLabel="Creating…">
      <Field name="name" label="Trip name" maxLength={120} placeholder="Rajasthan Trip" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field name="origin" label="Starting from" maxLength={120} placeholder="Delhi" {...place("origin")} />
        <Field name="destination" label="Going to" maxLength={120} placeholder="Udaipur" {...place("destination")} />
        <div className="sm:col-span-2 empty:hidden">
          <DestinationPreview {...places} onPick={pick} />
        </div>
        <Field name="startDate" label="Start date" type="date" />
        <Field name="endDate" label="End date" type="date" />
        <div className="grid gap-2">
          <Label htmlFor="currency">Currency</Label>
          <select id="currency" name="currency" className={SELECT}>
            {CURRENCIES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="timeZone">Trip time zone</Label>
          <select id="timeZone" name="timeZone" className={SELECT}>
            {TIME_ZONES.map((zone) => (
              <option key={zone}>{zone}</option>
            ))}
          </select>
        </div>
      </div>
    </ActionForm>
  );
}
