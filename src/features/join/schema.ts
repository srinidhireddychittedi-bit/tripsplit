import { z } from "zod";

/** A 10-character join code or the 32-character token from a share link. */
export const inviteKeySchema = z
  .string()
  .trim()
  .regex(
    /^([A-Za-z2-9]{10}|[0-9a-f]{32})$/,
    "Enter the 10-character code from your invite.",
  );
