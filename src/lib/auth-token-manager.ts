/**
 * In-memory authentication token manager.
 *
 * Solves three problems in the previous implementation:
 *   1. Every API call independently called authClient.token(), multiplying
 *      requests to /api/auth/token (and tripping the auth rate limiter).
 *   2. Concurrent calls could race to refresh the token.
 *   3. Tokens were never reused even though the JWT is valid for 15 minutes.
 *
 * The manager caches a token until shortly before its `exp`, coalesces
 * concurrent fetches into a single request, and lets callers force a single
 * refresh after a 401 without creating concurrent refresh storms.
 */

export type TokenFetchResult = { token: string } | { error: unknown };

export type AuthTokenResult = { ok: true; token: string } | { ok: false; error: unknown };

export interface GetTokenOptions {
  forceRefresh?: boolean;
  /** Token that just failed; a refresh must not hand back this same token. */
  failedToken?: string;
}

export interface TokenManagerDeps {
  fetchToken: () => Promise<TokenFetchResult>;
  now?: () => number;
  /** Current authenticated user id; cached tokens for another subject are ignored. */
  getSubject?: () => string | null;
  ttlSafetyMs?: number;
  fallbackCacheMs?: number;
}

export interface AuthTokenManager {
  getToken: (options?: GetTokenOptions) => Promise<AuthTokenResult>;
  invalidate: (token?: string) => void;
  clear: () => void;
  prime: (token: string) => void;
  peek: () => string | null;
}

interface CachedToken {
  token: string;
  refreshAt: number;
  subject: string | null;
}

interface DecodedToken {
  exp: number | null;
  sub: string | null;
}

const DEFAULT_TTL_SAFETY_MS = 60_000;
const DEFAULT_FALLBACK_CACHE_MS = 30_000;
const MAX_REFRESH_ATTEMPTS = 3;

/**
 * Reads `exp` and `sub` from the JWT payload for cache scheduling only.
 * This is NOT verification: the backend remains the sole authority that
 * verifies signature, issuer, audience and expiry.
 */
export const decodeJwtPayload = (token: string): DecodedToken => {
  try {
    const parts = token.split(".");
    if (parts.length < 2) return { exp: null, sub: null };

    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const payload = JSON.parse(json) as { exp?: unknown; sub?: unknown };

    return {
      exp: typeof payload.exp === "number" && Number.isFinite(payload.exp) ? payload.exp : null,
      sub: typeof payload.sub === "string" && payload.sub.length > 0 ? payload.sub : null,
    };
  } catch {
    return { exp: null, sub: null };
  }
};

const computeRefreshAt = (
  exp: number | null,
  nowMs: number,
  ttlSafetyMs: number,
  fallbackCacheMs: number,
): number => {
  if (exp === null) return nowMs + fallbackCacheMs;
  return exp * 1000 - ttlSafetyMs;
};

export function createTokenManager(deps: TokenManagerDeps): AuthTokenManager {
  const { fetchToken, now = () => Date.now(), getSubject, ttlSafetyMs = DEFAULT_TTL_SAFETY_MS, fallbackCacheMs = DEFAULT_FALLBACK_CACHE_MS } = deps;

  let cached: CachedToken | null = null;
  let inFlight: Promise<AuthTokenResult> | null = null;
  let cacheGeneration = 0;

  const getCachedToken = (subject: string | null | undefined): string | null => {
    if (!cached || now() >= cached.refreshAt) return null;
    if (subject === undefined) return cached.token;
    // While the current user is not known yet, never reuse a cached token.
    if (subject === null) return null;
    return cached.subject === subject ? cached.token : null;
  };

  const fetchAndCache = (): Promise<AuthTokenResult> => {
    const generation = cacheGeneration;
    const promise = (async (): Promise<AuthTokenResult> => {
      try {
        const result = await fetchToken();
        if ("token" in result && typeof result.token === "string" && result.token.length > 0) {
          const { exp, sub } = decodeJwtPayload(result.token);
          if (generation === cacheGeneration) {
            cached = {
              token: result.token,
              refreshAt: computeRefreshAt(exp, now(), ttlSafetyMs, fallbackCacheMs),
              subject: sub,
            };
          }
          return { ok: true, token: result.token };
        }
        return { ok: false, error: "error" in result ? result.error : new Error("Authentication token missing") };
      } catch (error) {
        return { ok: false, error };
      }
    })();

    inFlight = promise;
    void promise.finally(() => {
      if (inFlight === promise) inFlight = null;
    });
    return promise;
  };

  const getToken = async (options: GetTokenOptions = {}): Promise<AuthTokenResult> => {
    const { forceRefresh = false, failedToken } = options;
    const subject = getSubject ? getSubject() : undefined;

    for (let attempt = 0; attempt < MAX_REFRESH_ATTEMPTS; attempt += 1) {
      if (!forceRefresh) {
        const cachedToken = getCachedToken(subject);
        if (cachedToken !== null) {
          return { ok: true, token: cachedToken };
        }
      }

      if (inFlight) {
        const shared = await inFlight;
        if (!shared.ok) return shared;
        // A concurrent refresh already produced a different token: reuse it.
        if (!failedToken || shared.token !== failedToken) return shared;
        // The shared fetch returned the token that just failed; loop once more
        // to force a genuinely new token (bounded by MAX_REFRESH_ATTEMPTS).
        continue;
      }

      if (forceRefresh) cached = null;
      return fetchAndCache();
    }

    return { ok: false, error: new Error("Unable to refresh authentication token") };
  };

  const invalidate = (token?: string): void => {
    if (!token || cached?.token === token) cached = null;
  };

  const clear = (): void => {
    cached = null;
    cacheGeneration += 1;
  };

  const prime = (token: string): void => {
    const { exp, sub } = decodeJwtPayload(token);
    cached = {
      token,
      refreshAt: computeRefreshAt(exp, now(), ttlSafetyMs, fallbackCacheMs),
      subject: sub,
    };
  };

  const peek = (): string | null => (cached && now() < cached.refreshAt ? cached.token : null);

  return { getToken, invalidate, clear, prime, peek };
}
