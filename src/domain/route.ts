/**
 * A route is an ordered list of stop ids; the first is the origin and the last
 * the destination. There is one journey segment per consecutive pair.
 */
export type Segment = { fromStopId: string; toStopId: string };

export const MIN_STOPS = 2;

function assertDistinct(stopIds: readonly string[]) {
  if (new Set(stopIds).size !== stopIds.length) {
    throw new RangeError("A stop is listed twice.");
  }
}

function assertIndex(index: number, max: number) {
  if (!Number.isInteger(index) || index < 0 || index > max) {
    throw new RangeError(`No such position: ${index}`);
  }
}

export function insertStop(stopIds: readonly string[], stopId: string, index: number) {
  assertIndex(index, stopIds.length);
  const next = [...stopIds.slice(0, index), stopId, ...stopIds.slice(index)];
  assertDistinct(next);
  return next;
}

export function removeStop(stopIds: readonly string[], stopId: string) {
  if (!stopIds.includes(stopId)) throw new RangeError("No such stop.");
  if (stopIds.length <= MIN_STOPS) {
    throw new RangeError("A route needs an origin and a destination.");
  }
  return stopIds.filter((id) => id !== stopId);
}

export function moveStop(stopIds: readonly string[], stopId: string, index: number) {
  if (!stopIds.includes(stopId)) throw new RangeError("No such stop.");
  assertIndex(index, stopIds.length - 1);
  const rest = stopIds.filter((id) => id !== stopId);
  return [...rest.slice(0, index), stopId, ...rest.slice(index)];
}

/**
 * Works out what must change after the stops change. A pair that is still
 * adjacent keeps its segment, and with it the travel mode. A pair in the
 * opposite direction counts as a new journey.
 */
export function reconcileSegments<T extends Segment>(
  stopIds: readonly string[],
  existing: readonly T[],
): { keep: T[]; remove: T[]; add: Segment[] } {
  assertDistinct(stopIds);
  const wanted = stopIds.slice(1).map((toStopId, i) => ({ fromStopId: stopIds[i], toStopId }));
  const matches = (a: Segment, b: Segment) =>
    a.fromStopId === b.fromStopId && a.toStopId === b.toStopId;

  const keep = existing.filter((segment) => wanted.some((w) => matches(w, segment)));
  return {
    keep,
    remove: existing.filter((segment) => !keep.includes(segment)),
    add: wanted.filter((w) => !keep.some((segment) => matches(w, segment))),
  };
}

/**
 * Segment changes after one stop is added. Inserted between A and B, both new
 * journeys take the travel mode A to B had. At either end there is none to take.
 */
export function reconcileInsertion<T extends Segment & { mode: string | null }>(
  stopIds: readonly string[],
  existing: readonly T[],
  insertedId: string,
) {
  const change = reconcileSegments(stopIds, existing);
  const at = stopIds.indexOf(insertedId);
  const split = existing.find(
    (s) => s.fromStopId === stopIds[at - 1] && s.toStopId === stopIds[at + 1],
  );
  return { ...change, add: change.add.map((s) => ({ ...s, mode: split?.mode ?? null })) };
}
