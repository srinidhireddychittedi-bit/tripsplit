const MESSAGES: Record<string, string> = {
  forbidden: "You are not allowed to do that.",
  trip_closed: "This trip is closed.",
  version_conflict: "Someone else changed this first. Check the latest details and try again.",
  last_admin: "A trip needs an admin. Make someone else an admin first.",
  already_left: "They have already left.",
  cannot_promote: "Only someone with an account who is still on the trip can be an admin.",
  future_time: "Times cannot be later than the end of the trip.",
  not_joined_yet: "The joining time is still in the future. Correct it first.",
  invalid_times: "The departure must be after the joining time.",
  nothing_changed: "Nothing was changed.",
  reason_required: "Say why you are changing this.",
};

export const memberErrorMessage = (code: string) =>
  MESSAGES[code] ?? "Could not save. Please retry.";
