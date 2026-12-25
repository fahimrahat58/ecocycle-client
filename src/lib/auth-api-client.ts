/**
 * Authenticated API client wrapper shared by all three role dashboards.
 *
 * Behaviour:
 *   - Obtains a (cached / coalesced) JWT and attaches it to every request.
 *   - A transient token-fetch failure (network, 429, 5xx) NEVER redirects or
 *     signs the user out; it throws a retryable ApiRequestError instead.
 *   - A 401 from the API triggers exactly ONE token refresh + retry.
 *   - If the retry still returns 401, the session is re-checked through Better
 *     Auth (onAuthInvalid) and the route guard decides whether to redirect.
 *   - 403, 5xx and network errors are re-thrown untouched: no retry, no
 *     sign-out, no redirect.
 */

import { ApiRequestError, type ApiRequestOptions } from "./api";
import { getAuthErrorStatus } from "./auth-state";
import type { AuthTokenManager, GetTokenOptions } from "./auth-token-manager";

export type AuthDiagnosticSink = (event: string, details?: Record<string, unknown>) => void;

export interface AuthenticatedApiClientDeps {
  tokenManager: Pick<AuthTokenManager, "getToken">;
  request: <T>(endpoint: string, options: ApiRequestOptions & { token?: string }) => Promise<T>;
  /** Called when the session must be re-validated with Better Auth. */
  onAuthInvalid: (info: { source: "token" | "api"; endpoint: string }) => void;
  onDiagnostic?: AuthDiagnosticSink;
}

export interface AuthenticatedApiClient {
  call: <T>(endpoint: string, options?: ApiRequestOptions) => Promise<T>;
}

export function createAuthenticatedApiClient(deps: AuthenticatedApiClientDeps): AuthenticatedApiClient {
  const { tokenManager, request, onAuthInvalid, onDiagnostic } = deps;

  const failToken = (error: unknown, endpoint: string, stage: "initial" | "refresh"): never => {
    const status = getAuthErrorStatus(error);
    onDiagnostic?.("token_fetch_failed", { endpoint, status: status ?? undefined, stage });

    if (status === 401) {
      onAuthInvalid({ source: "token", endpoint });
      throw new ApiRequestError(
        401,
        "Your session has expired. Please sign in again.",
        undefined,
        "AUTH_REQUIRED",
      );
    }

    throw new ApiRequestError(
      status !== null && status >= 400 && status < 500 ? status : 503,
      "We couldn't verify your session right now. Please try again.",
      undefined,
      "AUTH_UNAVAILABLE",
    );
  };

  const call = async <T,>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> => {
    const first = await tokenManager.getToken();
    if (!first.ok) return failToken(first.error, endpoint, "initial");

    const firstToken = first.token;

    try {
      return await request<T>(endpoint, { ...options, token: firstToken });
    } catch (error) {
      if (!(error instanceof ApiRequestError)) throw error;

      if (error.status === 403) {
        onDiagnostic?.("api_forbidden", { endpoint, status: 403 });
        throw error;
      }

      if (error.status !== 401) throw error;

      onDiagnostic?.("api_auth_retry", { endpoint, status: 401 });
      const refreshOptions: GetTokenOptions = { forceRefresh: true, failedToken: firstToken };
      const refreshed = await tokenManager.getToken(refreshOptions);
      if (!refreshed.ok) return failToken(refreshed.error, endpoint, "refresh");

      try {
        return await request<T>(endpoint, { ...options, token: refreshed.token });
      } catch (retryError) {
        if (retryError instanceof ApiRequestError && retryError.status === 401) {
          onDiagnostic?.("api_auth_failure", { endpoint, status: 401 });
          onAuthInvalid({ source: "api", endpoint });
        }
        throw retryError;
      }
    }
  };

  return { call };
}
