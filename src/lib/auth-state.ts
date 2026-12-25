/**
 * Framework-free authentication state derivation.
 *
 * Better Auth's session atom starts as `{ data: null, isPending: true }` and,
 * importantly, sets `isPending: false` with `data: null` when the very first
 * `/get-session` request fails for ANY reason (network error, 429 rate limit,
 * 5xx). Treating that snapshot as "unauthenticated" is what caused the
 * intermittent redirect to /login.
 *
 * This module collapses the snapshot into exactly three states:
 *   - loading:       session not known yet OR a transient error occurred
 *                    (never redirect while loading)
 *   - authenticated: a session with a user is present
 *   - unauthenticated: the server conclusively said there is no session
 *                    (401 from /get-session, or a clean 200 with no session)
 */

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export type AuthReason =
  | "session-present"
  | "initial-loading"
  | "session-absent"
  | "unauthorized"
  | "transient-error";

export interface AuthSessionUser {
  id?: string;
  role?: string | null;
  name?: string | null;
  email?: string | null;
}

export interface AuthSessionSnapshot {
  data?: { user?: AuthSessionUser | null } | null;
  error?: unknown;
  isPending?: boolean;
  isRefetching?: boolean;
}

export interface AuthState {
  status: AuthStatus;
  role: string | null;
  userId: string | null;
  reason: AuthReason;
  errorStatus: number | null;
}

export type AppRole = "CUSTOMER" | "OPERATOR" | "ADMIN";

export const isAppRole = (value: string | null | undefined): value is AppRole =>
  value === "CUSTOMER" || value === "OPERATOR" || value === "ADMIN";

export const getRoleDashboardPath = (role: AppRole): string => {
  if (role === "ADMIN") return "/admin/dashboard";
  if (role === "OPERATOR") return "/operator/dashboard";
  return "/dashboard";
};

/**
 * Extracts an HTTP status from a Better Fetch / Better Auth error, or any
 * error-like object. Returns null for network failures where no HTTP response
 * was received.
 */
export const getAuthErrorStatus = (error: unknown): number | null => {
  if (!error || typeof error !== "object") return null;

  const candidate = error as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown } | null;
  };

  const raw = candidate.status ?? candidate.statusCode ?? candidate.response?.status;
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? raw : null;
};

export const deriveAuthState = (snapshot: AuthSessionSnapshot): AuthState => {
  const user = snapshot.data?.user ?? null;

  if (user) {
    return {
      status: "authenticated",
      role: typeof user.role === "string" && user.role.length > 0 ? user.role : null,
      userId: typeof user.id === "string" && user.id.length > 0 ? user.id : null,
      reason: "session-present",
      errorStatus: null,
    };
  }

  if (snapshot.isPending) {
    return {
      status: "loading",
      role: null,
      userId: null,
      reason: "initial-loading",
      errorStatus: null,
    };
  }

  const hasError = snapshot.error !== null && snapshot.error !== undefined;
  if (hasError) {
    const errorStatus = getAuthErrorStatus(snapshot.error);

    // Only a 401 from the session endpoint is conclusive evidence that the
    // session is invalid. Everything else (network failure, 429, 5xx, ...)
    // is treated as transient and keeps the UI in the loading state.
    if (errorStatus === 401) {
      return {
        status: "unauthenticated",
        role: null,
        userId: null,
        reason: "unauthorized",
        errorStatus,
      };
    }

    return {
      status: "loading",
      role: null,
      userId: null,
      reason: "transient-error",
      errorStatus,
    };
  }

  // No data, no error, and not pending: the server returned a clean response
  // without a session.
  return {
    status: "unauthenticated",
    role: null,
    userId: null,
    reason: "session-absent",
    errorStatus: null,
  };
};

/**
 * Returns where an authenticated user should be sent when they try to open a
 * route that belongs to a different role, or null when the role matches.
 * Known roles go to their own dashboard; unknown roles go to access-denied.
 */
export const resolveRoleDestination = (
  currentRole: string | null | undefined,
  requiredRole: string,
): string | null => {
  if (currentRole === requiredRole) return null;
  return isAppRole(currentRole) ? getRoleDashboardPath(currentRole) : "/access-denied";
};
