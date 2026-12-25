"use client";

/**
 * Runtime wiring for the shared authentication layer:
 *   - one token manager bound to Better Auth's jwtClient (`authClient.token()`)
 *   - one authenticated API client used by every dashboard hook
 *   - a single, bounded session-recovery scheduler (no infinite retries)
 */

import { authClient } from "./auth-client";
import { apiRequest } from "./api";
import { createTokenManager } from "./auth-token-manager";
import { createAuthenticatedApiClient } from "./auth-api-client";
import { logAuthEvent } from "./auth-diagnostics";

const MAX_SESSION_RETRY_ATTEMPTS = 3;
const SESSION_RETRY_DELAYS_MS = [1000, 2000, 4000];

let currentSubject: string | null = null;
let sessionRefetch: (() => Promise<void> | void) | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let retryAttempt = 0;

const tokenManager = createTokenManager({
  fetchToken: async () => {
    const result = await authClient.token();
    if (result.error || !result.data?.token) {
      return { error: result.error ?? new Error("Authentication token missing") };
    }
    return { token: result.data.token };
  },
  getSubject: () => currentSubject,
});

/**
 * Keeps the token cache aligned with the currently authenticated user.
 * Cleared when the user signs out or switches accounts so a token belonging
 * to a previous user can never be reused.
 */
export const setAuthSubject = (subject: string | null): void => {
  if (currentSubject === subject) return;
  const hadUser = currentSubject !== null;
  currentSubject = subject;
  if (subject === null || hadUser) {
    tokenManager.clear();
  }
};

export const clearAuthTokenCache = (): void => {
  tokenManager.clear();
};

export const primeAuthToken = (token: string): void => {
  tokenManager.prime(token);
};

export const registerSessionRefetch = (refetch: (() => Promise<void> | void) | null): void => {
  if (refetch) sessionRefetch = refetch;
};

const clearRetryTimer = (): void => {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
};

export const resetSessionRecovery = (): void => {
  clearRetryTimer();
  retryAttempt = 0;
};

const invokeSessionRefetch = (): void => {
  if (!sessionRefetch) return;
  try {
    const pending = sessionRefetch();
    if (pending && typeof (pending as Promise<void>).catch === "function") {
      void (pending as Promise<void>).catch(() => undefined);
    }
  } catch {
    // The session atom handles its own errors; recovery is best-effort.
  }
};

/**
 * Retries a failed `/get-session` a bounded number of times with backoff.
 * Used only for transient errors (network, 429, 5xx) while the auth state is
 * still "loading". Never triggers a redirect or sign-out.
 */
export const scheduleSessionRecovery = (): void => {
  if (retryTimer || !sessionRefetch) return;
  if (retryAttempt >= MAX_SESSION_RETRY_ATTEMPTS) return;

  const delay = SESSION_RETRY_DELAYS_MS[retryAttempt] ?? 4000;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    retryAttempt += 1;
    logAuthEvent("session_recovery", { attempt: retryAttempt });
    invokeSessionRefetch();
  }, delay);
};

/**
 * Asks Better Auth to re-validate the current session (used after a 401 so
 * the guard only redirects when the session is genuinely invalid).
 */
export const requestSessionRecheck = (): void => {
  clearRetryTimer();
  logAuthEvent("session_recheck");
  invokeSessionRefetch();
};

const apiClient = createAuthenticatedApiClient({
  tokenManager,
  request: (endpoint, options) => apiRequest(endpoint, options),
  onAuthInvalid: () => {
    requestSessionRecheck();
  },
  onDiagnostic: (event, details) => logAuthEvent(event as Parameters<typeof logAuthEvent>[0], details),
});

export const authenticatedApiRequest = apiClient.call;
