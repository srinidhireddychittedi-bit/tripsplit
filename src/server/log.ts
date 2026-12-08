type Detail = string | number | boolean | null | undefined;

/**
 * One JSON line per event, picked up by the host's log viewer. Only codes and
 * statuses: never names, emails, amounts or place names typed by people.
 */
export function logEvent(event: string, details: Record<string, Detail> = {}) {
  console.warn(JSON.stringify({ event, at: new Date().toISOString(), ...details }));
}
