/**
 * Safe, development-focused authentication diagnostics.
 *
 * - Disabled in production unless NEXT_PUBLIC_AUTH_DEBUG=1.
 * - Whitelists detail keys and only accepts primitive values, so JWTs,
 *   cookies, credentials, emails and other PII can never be logged here.
 */

export type AuthDiagnosticEvent =
  | "session_state"
  | "session_recovery"
  | "session_recheck"
  | "guard_redirect"
  | "token_fetch_failed"
  | "api_auth_retry"
  | "api_auth_failure"
  | "api_forbidden";

const ALLOWED_DETAIL_KEYS = [
  "reason",
  "status",
  "role",
  "route",
  "target",
  "attempt",
  "endpoint",
  "stage",
  "source",
] as const;

const MAX_VALUE_LENGTH = 200;

export const isAuthDiagnosticsEnabled = (): boolean =>
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_AUTH_DEBUG === "1";

export const sanitizeAuthDiagnosticDetails = (
  details?: Record<string, unknown>,
): Record<string, string | number | boolean> => {
  const safe: Record<string, string | number | boolean> = {};
  if (!details) return safe;

  for (const key of ALLOWED_DETAIL_KEYS) {
    const value = details[key];
    if (typeof value === "number" || typeof value === "boolean") {
      safe[key] = value;
    } else if (typeof value === "string") {
      // Strip query strings / fragments from route-like values so identifiers
      // or tokens passed in URLs are not written to logs.
      const cleaned = value.split("?")[0].split("#")[0].slice(0, MAX_VALUE_LENGTH);
      if (cleaned) safe[key] = cleaned;
    }
  }

  return safe;
};

export const logAuthEvent = (
  event: AuthDiagnosticEvent,
  details?: Record<string, unknown>,
): void => {
  if (!isAuthDiagnosticsEnabled()) return;
  console.info(`[auth:${event}]`, sanitizeAuthDiagnosticDetails(details));
};
