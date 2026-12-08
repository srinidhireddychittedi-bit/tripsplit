"use client";

import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DestinationPreview } from "@/features/map/destination-preview";
import { PlaceField } from "@/features/map/place-field";
import type { Place } from "@/features/map/places";
import { useState } from "react";
import { createTrip } from "./actions";
import { CURRENCIES, TIME_ZONES } from "./options";

const SELECT = "field-select";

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
  const [chosen, setChosen] = useState<{ origin: Place | null; destination: Place | null }>({
    origin: null,
    destination: null,
  });

  return (
    <ActionForm action={createTrip} submitLabel="Create trip" pendingLabel="Creating…">
      <Field name="name" label="Trip name" maxLength={120} placeholder="Rajasthan Trip" />
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <PlaceField
          name="origin"
          label="Starting from"
          placeholder="Delhi"
          required
          onChosen={(origin) => setChosen((c) => ({ ...c, origin }))}
        />
        <PlaceField
          name="destination"
          label="Going to"
          placeholder="Udaipur"
          required
          onChosen={(destination) => setChosen((c) => ({ ...c, destination }))}
        />
        <div className="sm:col-span-2 empty:hidden">
          <DestinationPreview {...chosen} />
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
