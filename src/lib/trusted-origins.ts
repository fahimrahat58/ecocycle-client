/**
 * Exact-origin allowlist for Better Auth.
 *
 * Wildcard patterns such as "https://*.vercel.app" are never accepted: any
 * attacker-controlled Vercel deployment would otherwise be a trusted origin
 * for auth callbacks and redirects. Only explicitly configured production and
 * approved preview origins, plus local development origins, are trusted.
 */

const LOCALHOST_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001",
] as const;

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

const isLocalhostOrigin = (origin: string): boolean => {
  try {
    return LOCAL_HOSTNAMES.has(new URL(origin).hostname);
  } catch {
    return false;
  }
};

/**
 * Production deployments (Vercel sets VERCEL=1) never trust localhost origins,
 * even if a local env file leaks into the build. Local development keeps the
 * fixed localhost list and must not trust the production domain.
 */
export const isProductionDeployment = (
  env: TrustedOriginEnv = process.env,
): boolean => Boolean(env.VERCEL?.trim());

export const normalizeOrigin = (value: string | undefined): string | null => {
  const trimmed = value?.trim();

  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);

    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash ||
      /[*?]/.test(url.hostname)
    ) {
      return null;
    }

    return url.origin;
  } catch {
    return null;
  }
};

const parseOriginList = (value: string | undefined): string[] =>
  (value ?? "")
    .split(",")
    .map((entry) => normalizeOrigin(entry))
    .filter((origin): origin is string => Boolean(origin));

export type TrustedOriginEnv = Readonly<Record<string, string | undefined>>;

export const resolveTrustedOrigins = (
  env: TrustedOriginEnv = process.env,
): string[] => {
  const configured = [
    env.BETTER_AUTH_URL,
    env.NEXT_PUBLIC_BETTER_AUTH_URL,
    env.NEXT_PUBLIC_APP_URL,
    ...parseOriginList(env.ECOCYCLE_TRUSTED_ORIGINS),
  ]
    .map(normalizeOrigin)
    .filter((origin): origin is string => Boolean(origin));

  if (isProductionDeployment(env)) {
    // Production: explicitly configured HTTPS origins only. No localhost.
    return Array.from(new Set(configured.filter((origin) => origin.startsWith("https://"))));
  }

  // Local development: configured origins plus the fixed localhost list.
  return Array.from(new Set([...configured, ...LOCALHOST_ORIGINS]));
};

export const isTrustedOrigin = (
  origin: string,
  env: TrustedOriginEnv = process.env,
): boolean => {
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;
  // Explicit production model: a localhost origin is never trusted there,
  // even if it was listed in the environment configuration by mistake.
  if (isProductionDeployment(env) && isLocalhostOrigin(normalized)) return false;
  return resolveTrustedOrigins(env).includes(normalized);
};

/**
 * Better Auth reads BETTER_AUTH_TRUSTED_ORIGINS directly (without our
 * validator), so fail fast if an environment introduces a wildcard there.
 */
export const assertNoWildcardTrustedOriginEnv = (
  env: TrustedOriginEnv = process.env,
): void => {
  const raw = env.BETTER_AUTH_TRUSTED_ORIGINS;
  if (raw && /[*?]/.test(raw)) {
    throw new Error(
      "BETTER_AUTH_TRUSTED_ORIGINS must contain exact origins only; wildcards are not allowed",
    );
  }
};
