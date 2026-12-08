import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PlaceField } from "@/features/map/place-field";

export type StopValues = {
  name: string;
  arrival: string;
  departure: string;
  stayHours: string;
  notes: string;
};

export function StopFields({ id, values }: { id: string; values?: StopValues }) {
  const field = (
    name: keyof StopValues,
    label: string,
    props: React.ComponentProps<typeof Input> = {},
  ) => (
    <div className="grid gap-1">
      <Label htmlFor={`${name}-${id}`}>{label}</Label>
      <Input id={`${name}-${id}`} name={name} defaultValue={values?.[name]} {...props} />
    </div>
  );

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {/* Full width, so an open list of suggestions does not stretch a neighbour. */}
      <div className="sm:col-span-2">
        <PlaceField name="name" label="Place" defaultValue={values?.name} required />
      </div>
      {field("arrival", "Arrive (optional)", { type: "datetime-local" })}
      {field("departure", "Leave (optional)", { type: "datetime-local" })}
      {field("stayHours", "Stay in hours (optional)", { type: "number", min: 0, step: "any" })}
      {field("notes", "Notes (optional)", { maxLength: 2000 })}
    </div>
  );
}
