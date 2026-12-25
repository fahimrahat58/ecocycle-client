import assert from "node:assert/strict";
import { test } from "node:test";
import {
  deriveAuthState,
  getAuthErrorStatus,
  resolveRoleDestination,
} from "../src/lib/auth-state";
import { createTokenManager } from "../src/lib/auth-token-manager";
import { createAuthenticatedApiClient } from "../src/lib/auth-api-client";
import { ApiRequestError } from "../src/lib/api";

const makeJwt = (payload: Record<string, unknown>): string => {
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "EdDSA", typ: "JWT" })}.${encode(payload)}.signature`;
};

const userSession = (role: string, id = "user-1") => ({
  data: { user: { id, role, name: "Test User", email: "test@example.com" } },
  error: null,
  isPending: false,
  isRefetching: false,
});

test("deriveAuthState: session with user is authenticated even while refetching or after a transient refetch error", () => {
  const base = deriveAuthState(userSession("CUSTOMER"));
  assert.equal(base.status, "authenticated");
  assert.equal(base.role, "CUSTOMER");
  assert.equal(base.userId, "user-1");

  const refetching = deriveAuthState({ ...userSession("ADMIN"), isRefetching: true });
  assert.equal(refetching.status, "authenticated");

  const staleWithError = deriveAuthState({
    ...userSession("OPERATOR"),
    error: { status: 500, message: "boom" },
  });
  assert.equal(staleWithError.status, "authenticated");
});

test("deriveAuthState: initial pending state is loading", () => {
  const state = deriveAuthState({ data: null, error: null, isPending: true });
  assert.equal(state.status, "loading");
  assert.equal(state.reason, "initial-loading");
});

test("deriveAuthState: 401 from get-session is conclusively unauthenticated", () => {
  const state = deriveAuthState({
    data: null,
    error: { status: 401, statusText: "Unauthorized" },
    isPending: false,
  });
  assert.equal(state.status, "unauthenticated");
  assert.equal(state.reason, "unauthorized");
  assert.equal(state.errorStatus, 401);
});

test("deriveAuthState: clean response without a session is conclusively unauthenticated", () => {
  const state = deriveAuthState({ data: null, error: null, isPending: false });
  assert.equal(state.status, "unauthenticated");
  assert.equal(state.reason, "session-absent");
});

test("deriveAuthState: transient failures never become unauthenticated", () => {
  const transientErrors: unknown[] = [
    { status: 429, message: "Too many requests" },
    { status: 500, message: "Server error" },
    { status: 503, message: "Unavailable" },
    new TypeError("Failed to fetch"),
    new Error("Network timeout"),
  ];

  for (const error of transientErrors) {
    const state = deriveAuthState({ data: null, error, isPending: false });
    assert.equal(state.status, "loading", `error ${String(error)} must stay loading`);
    assert.equal(state.reason, "transient-error");
  }
});

test("getAuthErrorStatus reads status/statusCode/response.status and rejects network errors", () => {
  assert.equal(getAuthErrorStatus({ status: 401 }), 401);
  assert.equal(getAuthErrorStatus({ statusCode: 429 }), 429);
  assert.equal(getAuthErrorStatus({ response: { status: 500 } }), 500);
  assert.equal(getAuthErrorStatus(new TypeError("fetch failed")), null);
  assert.equal(getAuthErrorStatus(null), null);
});

test("resolveRoleDestination sends wrong roles to their own dashboard and unknown roles to access-denied", () => {
  assert.equal(resolveRoleDestination("CUSTOMER", "CUSTOMER"), null);
  assert.equal(resolveRoleDestination("CUSTOMER", "OPERATOR"), "/dashboard");
  assert.equal(resolveRoleDestination("OPERATOR", "ADMIN"), "/operator/dashboard");
  assert.equal(resolveRoleDestination("ADMIN", "CUSTOMER"), "/admin/dashboard");
  assert.equal(resolveRoleDestination(null, "ADMIN"), "/access-denied");
  assert.equal(resolveRoleDestination("MYSTERY", "ADMIN"), "/access-denied");
});

test("token manager caches a valid token and coalesces concurrent fetches", async () => {
  let calls = 0;
  const now = 1_000_000_000_000;
  const token = makeJwt({ sub: "user-1", exp: Math.floor(now / 1000) + 900 });
  const manager = createTokenManager({
    fetchToken: async () => {
      calls += 1;
      await Promise.resolve();
      return { token };
    },
    now: () => now,
  });

  const [first, second] = await Promise.all([manager.getToken(), manager.getToken()]);
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.equal(calls, 1);

  const third = await manager.getToken();
  assert.equal(third.ok, true);
  assert.equal(calls, 1);
});

test("token manager refreshes when the cached token nears expiry", async () => {
  let now = 1_000_000_000_000;
  let calls = 0;
  const manager = createTokenManager({
    fetchToken: async () => {
      calls += 1;
      return { token: makeJwt({ sub: "user-1", exp: Math.floor(now / 1000) + 900 }) };
    },
    now: () => now,
  });

  await manager.getToken();
  assert.equal(calls, 1);

  // Move to within 60 seconds of expiry (refreshAt = exp - 60s).
  now += 850_000;
  await manager.getToken();
  assert.equal(calls, 2);
});

test("token manager force refresh never returns the failed token", async () => {
  let calls = 0;
  const now = 1_000_000_000_000;
  const manager = createTokenManager({
    fetchToken: async () => {
      calls += 1;
      return { token: makeJwt({ sub: "user-1", exp: Math.floor(now / 1000) + 900, v: calls }) };
    },
    now: () => now,
  });

  const first = await manager.getToken();
  assert.equal(first.ok, true);
  assert.equal(calls, 1);
  if (!first.ok) return;

  const refreshed = await manager.getToken({ forceRefresh: true, failedToken: first.token });
  assert.equal(refreshed.ok, true);
  assert.equal(calls, 2);
  if (!refreshed.ok) return;
  assert.notEqual(refreshed.token, first.token);
});

test("token manager does not reuse a token cached for another user", async () => {
  let subject = "user-1";
  let calls = 0;
  const now = 1_000_000_000_000;
  const manager = createTokenManager({
    fetchToken: async () => {
      calls += 1;
      return { token: makeJwt({ sub: subject, exp: Math.floor(now / 1000) + 900, v: calls }) };
    },
    now: () => now,
    getSubject: () => subject,
  });

  await manager.getToken();
  assert.equal(calls, 1);

  subject = "user-2";
  const result = await manager.getToken();
  assert.equal(result.ok, true);
  assert.equal(calls, 2);
  if (result.ok) {
    const payload = JSON.parse(Buffer.from(result.token.split(".")[1], "base64url").toString());
    assert.equal(payload.sub, "user-2");
  }
});

test("token manager returns transient failures without caching and recovers on the next call", async () => {
  let calls = 0;
  const now = 1_000_000_000_000;
  const manager = createTokenManager({
    fetchToken: async () => {
      calls += 1;
      if (calls === 1) return { error: { status: 429, message: "rate limited" } };
      return { token: makeJwt({ sub: "user-1", exp: Math.floor(now / 1000) + 900 }) };
    },
    now: () => now,
  });

  const failed = await manager.getToken();
  assert.equal(failed.ok, false);

  const recovered = await manager.getToken();
  assert.equal(recovered.ok, true);
  assert.equal(calls, 2);
});

const createTokenStub = (
  handler: (options?: { forceRefresh?: boolean; failedToken?: string }) =>
    | { ok: true; token: string }
    | { ok: false; error: unknown },
) => {
  let calls = 0;
  const optionsSeen: Array<{ forceRefresh?: boolean; failedToken?: string } | undefined> = [];
  return {
    tokenManager: {
      getToken: async (options?: { forceRefresh?: boolean; failedToken?: string }) => {
        calls += 1;
        optionsSeen.push(options);
        return handler(options);
      },
    },
    get calls() {
      return calls;
    },
    optionsSeen,
  };
};

test("API client attaches the token and returns the response", async () => {
  const stub = createTokenStub(() => ({ ok: true, token: "token-1" }));
  const seenTokens: Array<string | undefined> = [];
  const client = createAuthenticatedApiClient({
    tokenManager: stub.tokenManager,
    request: async <T,>(_endpoint: string, options: { token?: string }) => {
      seenTokens.push(options.token);
      return { ok: true } as T;
    },
    onAuthInvalid: () => assert.fail("onAuthInvalid must not be called"),
  });

  const result = await client.call<{ ok: boolean }>("/me");
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(seenTokens, ["token-1"]);
});

test("API client retries once with a refreshed token after a 401", async () => {
  const stub = createTokenStub((options) =>
    options?.forceRefresh ? { ok: true, token: "token-2" } : { ok: true, token: "token-1" },
  );
  const seenTokens: Array<string | undefined> = [];
  let invalidations = 0;
  const client = createAuthenticatedApiClient({
    tokenManager: stub.tokenManager,
    request: async <T,>(_endpoint: string, options: { token?: string }) => {
      seenTokens.push(options.token);
      if (options.token === "token-1") {
        throw new ApiRequestError(401, "Invalid or expired token", undefined, "TOKEN_EXPIRED");
      }
      return { ok: true } as T;
    },
    onAuthInvalid: () => {
      invalidations += 1;
    },
  });

  const result = await client.call<{ ok: boolean }>("/requests");
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(seenTokens, ["token-1", "token-2"]);
  assert.equal(stub.calls, 2);
  assert.equal(stub.optionsSeen[1]?.forceRefresh, true);
  assert.equal(stub.optionsSeen[1]?.failedToken, "token-1");
  assert.equal(invalidations, 0);
});

test("API client re-checks the session (not sign-out) when the retry still returns 401", async () => {
  const stub = createTokenStub((options) =>
    options?.forceRefresh ? { ok: true, token: "token-2" } : { ok: true, token: "token-1" },
  );
  let requestCalls = 0;
  let invalidations = 0;
  const client = createAuthenticatedApiClient({
    tokenManager: stub.tokenManager,
    request: async <T,>() => {
      requestCalls += 1;
      throw new ApiRequestError(401, "Invalid or expired token") as T;
    },
    onAuthInvalid: () => {
      invalidations += 1;
    },
  });

  await assert.rejects(() => client.call("/requests"), (error: unknown) => {
    assert.ok(error instanceof ApiRequestError);
    assert.equal(error.status, 401);
    return true;
  });
  assert.equal(requestCalls, 2, "must not retry more than once");
  assert.equal(invalidations, 1);
});

test("API client never retries or invalidates on 403, 5xx or network errors", async () => {
  for (const failure of [
    new ApiRequestError(403, "Access denied"),
    new ApiRequestError(500, "Server error"),
    new TypeError("Failed to fetch"),
  ]) {
    const stub = createTokenStub(() => ({ ok: true, token: "token-1" }));
    let requestCalls = 0;
    let invalidations = 0;
    const client = createAuthenticatedApiClient({
      tokenManager: stub.tokenManager,
      request: async <T,>() => {
        requestCalls += 1;
        throw failure as T;
      },
      onAuthInvalid: () => {
        invalidations += 1;
      },
    });

    await assert.rejects(() => client.call("/requests"));
    assert.equal(requestCalls, 1);
    assert.equal(invalidations, 0);
    assert.equal(stub.calls, 1);
  }
});

test("API client treats a transient token-fetch failure as retryable, never as invalid session", async () => {
  for (const [tokenError, expectedStatus] of [
    [{ status: 429, message: "Too many requests" }, 429],
    [{ status: 500, message: "Server error" }, 503],
    [new TypeError("Failed to fetch"), 503],
  ] as const) {
    const stub = createTokenStub(() => ({ ok: false, error: tokenError }));
    let requestCalls = 0;
    let invalidations = 0;
    const client = createAuthenticatedApiClient({
      tokenManager: stub.tokenManager,
      request: async <T,>() => {
        requestCalls += 1;
        return {} as T;
      },
      onAuthInvalid: () => {
        invalidations += 1;
      },
    });

    await assert.rejects(() => client.call("/requests"), (error: unknown) => {
      assert.ok(error instanceof ApiRequestError);
      assert.equal(error.status, expectedStatus);
      assert.equal(error.code, "AUTH_UNAVAILABLE");
      return true;
    });
    assert.equal(requestCalls, 0);
    assert.equal(invalidations, 0);
  }
});

test("API client re-checks the session when the token endpoint returns 401", async () => {
  const stub = createTokenStub(() => ({ ok: false, error: { status: 401, message: "Unauthorized" } }));
  let invalidations = 0;
  const client = createAuthenticatedApiClient({
    tokenManager: stub.tokenManager,
    request: async <T,>() => ({}) as T,
    onAuthInvalid: () => {
      invalidations += 1;
    },
  });

  await assert.rejects(() => client.call("/requests"), (error: unknown) => {
    assert.ok(error instanceof ApiRequestError);
    assert.equal(error.status, 401);
    assert.equal(error.code, "AUTH_REQUIRED");
    return true;
  });
  assert.equal(invalidations, 1);
});
