import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateTrip } from "./actions";

/** Name and dates, for admins. The database enforces the same rule. */
export function TripSettings({
  trip,
}: {
  trip: { id: string; version: number; name: string; start_date: string; end_date: string };
}) {
  return (
    <details className="reveal text-sm">
      <summary>Trip settings</summary>
      <div className="max-w-xl pt-3">
        <ActionForm
          action={updateTrip}
          hidden={{ tripId: trip.id, version: trip.version }}
          submitLabel="Save settings"
          pendingLabel="Saving…"
        >
          {/* Keyed so the fields always match the version being submitted. */}
          <div key={trip.version} className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1 sm:col-span-2">
              <Label htmlFor="trip-name">Trip name</Label>
              <Input id="trip-name" name="name" defaultValue={trip.name} maxLength={120} required />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="trip-start">Start date</Label>
              <Input
                id="trip-start"
                name="startDate"
                type="date"
                defaultValue={trip.start_date}
                required
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="trip-end">End date</Label>
              <Input
                id="trip-end"
                name="endDate"
                type="date"
                defaultValue={trip.end_date}
                required
              />
            </div>
          </div>
        </ActionForm>
      </div>
    </details>
  );
}
