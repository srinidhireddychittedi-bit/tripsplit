import { ActionForm } from "@/components/action-form";
import { StopPlace } from "@/features/map/stop-place";
import { Pencil, Plus } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { getTrip } from "@/features/trips/queries";
import { formatDateTime, toLocalInput } from "@/lib/datetime";
import {
  addStop,
  removeStop,
  reorderStop,
  setLeg,
  updateStop,
} from "./actions";
import { MODES } from "./schema";
import { StopFields } from "./stop-fields";

type Trip = NonNullable<Awaited<ReturnType<typeof getTrip>>>;

const SELECT = "field-select";

function stay(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return (
    [hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(" ") ||
    "0 min"
  );
}

export function RouteCard({
  trip,
  canEdit,
  readOnlyReason,
}: {
  trip: Trip;
  canEdit: boolean;
  /** Why the route cannot be changed, said instead of silently hiding controls. */
  readOnlyReason?: string;
}) {
  const stops = [...trip.route_stops].sort((a, b) => a.position - b.position);
  const legs = new Map(trip.route_segments.map((s) => [s.from_stop_id, s]));
  const base = { tripId: trip.id, routeVersion: trip.route_version };
  const local = (value: string | null) =>
    value ? toLocalInput(value, trip.timezone) : "";

  return (
    <Card>
      <CardHeader>
        <h2 className="text-primary">Your route</h2>
        {canEdit ? (
          <p className="text-sm text-muted-foreground">
            Add a stop, edit any place (the start and destination too), change how you
            travel, or reorder.
          </p>
        ) : (
          readOnlyReason && (
            <p role="note" className="rounded-lg bg-secondary px-3 py-2 text-sm">
              {readOnlyReason}
            </p>
          )
        )}
      </CardHeader>
      <CardContent className="grid gap-4">
        {canEdit && (
          <details id="add-stop" className="reveal reveal-primary text-sm">
            <summary>
              <Plus className="size-4" aria-hidden /> Add a stop
            </summary>
            <div className="pt-3">
              <ActionForm
                action={addStop}
                hidden={base}
                submitLabel="Add stop"
                pendingLabel="Adding…"
              >
                <div key={trip.route_version} className="grid gap-3">
                  <div className="grid gap-1">
                    <Label htmlFor="position">Where in the route?</Label>
                    <select
                      id="position"
                      name="position"
                      // Before the destination is the usual place.
                      defaultValue={stops.length - 1}
                      className={SELECT}
                    >
                      <option value={0}>
                        Before {stops[0]?.name} (new start)
                      </option>
                      {stops.map((stop, index) => (
                        <option key={stop.id} value={index + 1}>
                          After {stop.name}
                          {index === stops.length - 1
                            ? " (new destination)"
                            : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <StopFields id="new" />
                </div>
              </ActionForm>
            </div>
          </details>
        )}
        <ol className="grid gap-1">
          {stops.map((stop, index) => {
            const leg =
              index < stops.length - 1 ? legs.get(stop.id) : undefined;
            const details = [
              stop.arrival_at &&
                `Arrive ${formatDateTime(stop.arrival_at, trip.timezone)}`,
              stop.departure_at &&
                `Leave ${formatDateTime(stop.departure_at, trip.timezone)}`,
              stop.stay_minutes !== null && `Stay ${stay(stop.stay_minutes)}`,
            ].filter(Boolean);

            return (
              <li
                key={stop.id}
                className="stop-item relative pl-10"
              >
                <span
                  aria-hidden
                  className="absolute left-0 top-0 grid size-7 place-items-center rounded-full border-2 border-coral bg-card text-xs font-semibold text-coral"
                >
                  {index + 1}
                </span>
                {index < stops.length - 1 && (
                  <span
                    aria-hidden
                    className="absolute bottom-0 left-[13px] top-8 border-l-2 border-dashed border-coral/40"
                  />
                )}
                <p className="pt-0.5 font-semibold">{stop.name}</p>
                {(index === 0 || index === stops.length - 1) && (
                  <p className="text-xs font-medium uppercase tracking-wider text-coral">
                    {index === 0 ? "Start" : "Destination"}
                  </p>
                )}
                <StopPlace name={stop.name} />
                {details.length > 0 && (
                  <p className="text-sm text-muted-foreground">
                    {details.join(" · ")}
                  </p>
                )}
                {stop.notes && <p className="text-sm">{stop.notes}</p>}
                {canEdit && (
                  <details className="reveal pt-1 text-sm">
                    <summary>
                      <Pencil className="size-3.5" aria-hidden /> Edit{" "}
                      {index === 0 ? "start" : index === stops.length - 1 ? "destination" : "stop"}
                    </summary>
                    <div className="grid gap-3 py-2">
                      <ActionForm
                        action={updateStop}
                        hidden={{ ...base, stopId: stop.id }}
                        submitLabel="Save stop"
                        pendingLabel="Saving…"
                      >
                        {/* Only the fields are keyed: keying the form would drop its message. */}
                        <StopFields
                          key={trip.route_version}
                          id={stop.id}
                          values={{
                            name: stop.name,
                            arrival: local(stop.arrival_at),
                            departure: local(stop.departure_at),
                            stayHours:
                              stop.stay_minutes === null
                                ? ""
                                : String(stop.stay_minutes / 60),
                            notes: stop.notes ?? "",
                          }}
                        />
                      </ActionForm>
                      <div className="flex flex-wrap gap-2">
                        {index > 0 && (
                          <ActionForm
                            action={reorderStop}
                            hidden={{ ...base, stopId: stop.id, to: index - 1 }}
                            submitLabel="Move earlier"
                            pendingLabel="Moving…"
                            variant="outline"
                          />
                        )}
                        {index < stops.length - 1 && (
                          <ActionForm
                            action={reorderStop}
                            hidden={{ ...base, stopId: stop.id, to: index + 1 }}
                            submitLabel="Move later"
                            pendingLabel="Moving…"
                            variant="outline"
                          />
                        )}
                        {stops.length > 2 && (
                          <ActionForm
                            action={removeStop}
                            hidden={{ ...base, stopId: stop.id }}
                            submitLabel="Remove stop"
                            pendingLabel="Removing…"
                            variant="ghost"
                          />
                        )}
                      </div>
                    </div>
                  </details>
                )}
                {leg && (
                  <div className="grid justify-items-start gap-1 py-3 text-sm">
                    <p className="text-muted-foreground">
                      {MODES[leg.mode as keyof typeof MODES] ??
                        "Travel mode not chosen"}
                      {leg.notes && ` · ${leg.notes}`}
                    </p>
                    {canEdit && (
                      <details className="reveal justify-self-stretch">
                        <summary>
                          {leg.mode ? "Change travel" : "Choose travel mode"}
                        </summary>
                        <div className="py-2">
                          <ActionForm
                            action={setLeg}
                            hidden={{ ...base, segmentId: leg.id }}
                            submitLabel="Save travel"
                            pendingLabel="Saving…"
                          >
                            <div
                              key={trip.route_version}
                              className="grid gap-3"
                            >
                              <div className="grid gap-1">
                                <Label htmlFor={`mode-${leg.id}`}>
                                  Travel by
                                </Label>
                                <select
                                  id={`mode-${leg.id}`}
                                  name="mode"
                                  defaultValue={leg.mode ?? ""}
                                  className={SELECT}
                                >
                                  <option value="">Not chosen</option>
                                  {Object.entries(MODES).map(
                                    ([value, label]) => (
                                      <option key={value} value={value}>
                                        {label}
                                      </option>
                                    ),
                                  )}
                                </select>
                              </div>
                              <div className="grid gap-1">
                                <Label htmlFor={`leg-notes-${leg.id}`}>
                                  Notes (optional)
                                </Label>
                                <Input
                                  id={`leg-notes-${leg.id}`}
                                  name="notes"
                                  maxLength={2000}
                                  defaultValue={leg.notes ?? ""}
                                />
                              </div>
                            </div>
                          </ActionForm>
                        </div>
                      </details>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>

      </CardContent>
    </Card>
  );
}
