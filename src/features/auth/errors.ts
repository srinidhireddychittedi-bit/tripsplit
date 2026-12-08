const MESSAGES: Record<string, string> = {
  invalid_credentials: "Wrong email or password.",
  user_already_exists: "That email already has an account. Sign in instead.",
  weak_password: "Choose a stronger password.",
  same_password: "Choose a password different from your current one.",
  email_not_confirmed: "Confirm your email first, then sign in.",
  over_request_rate_limit: "Too many attempts. Wait a few minutes and retry.",
  over_email_send_rate_limit: "Too many emails sent. Try again later.",
  anonymous_provider_disabled: "The demo is not enabled on this server yet.",
};

/** Never shows raw server errors to the visitor. */
export function authErrorMessage(error: { code?: string }) {
  return (
    MESSAGES[error.code ?? ""] ?? "Something went wrong. Please try again."
  );
}
