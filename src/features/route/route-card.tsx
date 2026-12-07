import { ActionForm } from "@/components/action-form";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { getTrip } from "@/features/trips/queries";
import { formatDateTime, toLocalInput } from "@/lib/datetime";
import { addStop, removeStop, reorderStop, setLeg, updateStop } from "./actions";
import { MODES } from "./schema";
import { StopFields } from "./stop-fields";

type Trip = NonNullable<Awaited<ReturnType<typeof getTrip>>>;

const SELECT = "h-9 w-full rounded-md border border-input bg-background px-2 text-base md:text-sm";

function stay(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(" ") || "0 min";
}

export function RouteCard({ trip, canEdit }: { trip: Trip; canEdit: boolean }) {
  const stops = [...trip.route_stops].sort((a, b) => a.position - b.position);
  const legs = new Map(trip.route_segments.map((s) => [s.from_stop_id, s]));
  const base = { tripId: trip.id, routeVersion: trip.route_version };
  const local = (value: string | null) => (value ? toLocalInput(value, trip.timezone) : "");

  return (
    <Card>
      <CardHeader>
        <h2 className="font-semibold text-primary">Route</h2>
      </CardHeader>
      <CardContent className="grid gap-4">
        <ol className="grid gap-1">
          {stops.map((stop, index) => {
            const leg = index < stops.length - 1 ? legs.get(stop.id) : undefined;
            const details = [
              stop.arrival_at && `Arrive ${formatDateTime(stop.arrival_at, trip.timezone)}`,
              stop.departure_at && `Leave ${formatDateTime(stop.departure_at, trip.timezone)}`,
              stop.stay_minutes !== null && `Stay ${stay(stop.stay_minutes)}`,
            ].filter(Boolean);

            return (
              <li key={stop.id}>
                <p className="font-medium">{stop.name}</p>
                {details.length > 0 && (
                  <p className="text-sm text-muted-foreground">{details.join(" · ")}</p>
                )}
                {stop.notes && <p className="text-sm">{stop.notes}</p>}
                {canEdit && (
                  <details className="text-sm">
                    <summary className="cursor-pointer py-1 text-primary">Edit stop</summary>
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
                              stop.stay_minutes === null ? "" : String(stop.stay_minutes / 60),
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
                  <div className="border-l-2 border-coral py-2 pl-3 text-sm">
                    <p className="text-muted-foreground">
                      {MODES[leg.mode as keyof typeof MODES] ?? "Travel mode not chosen"}
                      {leg.notes && ` · ${leg.notes}`}
                    </p>
                    {canEdit && (
                      <details>
                        <summary className="cursor-pointer py-1 text-primary">
                          {leg.mode ? "Change travel" : "Choose travel mode"}
                        </summary>
                        <div className="py-2">
                          <ActionForm
                            action={setLeg}
                            hidden={{ ...base, segmentId: leg.id }}
                            submitLabel="Save travel"
                            pendingLabel="Saving…"
                          >
                            <div key={trip.route_version} className="grid gap-3">
                              <div className="grid gap-1">
                                <Label htmlFor={`mode-${leg.id}`}>Travel by</Label>
                                <select
                                  id={`mode-${leg.id}`}
                                  name="mode"
                                  defaultValue={leg.mode ?? ""}
                                  className={SELECT}
                                >
                                  <option value="">Not chosen</option>
                                  {Object.entries(MODES).map(([value, label]) => (
                                    <option key={value} value={value}>
                                      {label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="grid gap-1">
                                <Label htmlFor={`leg-notes-${leg.id}`}>Notes (optional)</Label>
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

        {canEdit && (
          <details className="rounded-md border p-3 text-sm">
            <summary className="cursor-pointer font-medium text-primary">Add a stop</summary>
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
                      <option value={0}>Before {stops[0]?.name} (new start)</option>
                      {stops.map((stop, index) => (
                        <option key={stop.id} value={index + 1}>
                          After {stop.name}
                          {index === stops.length - 1 ? " (new destination)" : ""}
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
      </CardContent>
    </Card>
  );
}
