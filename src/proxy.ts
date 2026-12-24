import { NextResponse, type NextRequest } from "next/server";

interface AuthRateEntry {
  count: number;
  resetAt: number;
}

interface AuthRateStore {
  entries: Map<string, AuthRateEntry>;
  lastPrunedAt: number;
}

const WINDOW_MS = 15 * 60_000;
const SESSION_LIMIT = 120;
const MUTATION_LIMIT = 20;

// Best-effort per-instance limiter for Better Auth endpoints. On serverless
// multi-instance deployments a shared store (Upstash/Vercel WAF) is needed for
// globally enforced limits.
const globalStore = globalThis as typeof globalThis & {
  __ecocycleAuthRateStore?: AuthRateStore;
};

const getStore = (): AuthRateStore => {
  if (!globalStore.__ecocycleAuthRateStore) {
    globalStore.__ecocycleAuthRateStore = {
      entries: new Map(),
      lastPrunedAt: Date.now(),
    };
  }
  return globalStore.__ecocycleAuthRateStore;
};

const AUTH_MUTATION_PREFIXES = [
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // JWKS is called by the Express API to verify every authenticated request;
  // throttling it would break authentication for all users.
  if (pathname === "/api/auth/jwks") {
    return NextResponse.next();
  }

  const now = Date.now();
  const store = getStore();
  if (now - store.lastPrunedAt >= 60_000) {
    store.lastPrunedAt = now;
    for (const [key, entry] of store.entries) {
      if (entry.resetAt <= now) store.entries.delete(key);
    }
  }

  const ip =
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const scope = AUTH_MUTATION_PREFIXES.some((prefix) =>
    pathname.startsWith(`/api/auth${prefix}`),
  )
    ? "auth-mutation"
    : "auth-session";
  const max = scope === "auth-mutation" ? MUTATION_LIMIT : SESSION_LIMIT;
  const key = `${scope}:${ip}`;

  let entry = store.entries.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + WINDOW_MS };
    store.entries.set(key, entry);
  }
  entry.count += 1;

  const remaining = Math.max(0, max - entry.count);
  const resetSeconds = Math.ceil(entry.resetAt / 1000);

  if (entry.count > max) {
    return NextResponse.json(
      { success: false, message: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: {
          "X-RateLimit-Limit": String(max),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(resetSeconds),
          "Retry-After": String(Math.ceil((entry.resetAt - now) / 1000)),
        },
      },
    );
  }

  const response = NextResponse.next();
  response.headers.set("X-RateLimit-Limit", String(max));
  response.headers.set("X-RateLimit-Remaining", String(remaining));
  response.headers.set("X-RateLimit-Reset", String(resetSeconds));
  return response;
}

export const config = {
  matcher: "/api/auth/:path*",
};
