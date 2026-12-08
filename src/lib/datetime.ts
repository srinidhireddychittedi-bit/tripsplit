/** Display and form values for instants, always in a trip's time zone. */

export function formatDateTime(instant: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(instant));
}

/** A calendar date such as "2026-12-10", which has no time zone. */
export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(date),
  );
}

/** The value of a datetime-local input: wall-clock time in the zone. */
export function toLocalInput(instant: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) => {
    const value = parts.find((p) => p.type === type)?.value;
    if (value === undefined) throw new RangeError(`Cannot read ${type} of ${instant} in ${timeZone}`);
    return value;
  };
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}

/** The instant of a wall-clock time ("YYYY-MM-DDTHH:mm") in a zone. */
export function fromLocalInput(local: string, timeZone: string) {
  const wall = Date.parse(`${local}:00Z`);
  const offsetAt = (instant: number) =>
    Date.parse(`${toLocalInput(new Date(instant).toISOString(), timeZone)}:00Z`) - instant;
  // The second pass corrects for a daylight-saving change between the two.
  return new Date(wall - offsetAt(wall - offsetAt(wall))).toISOString();
}
