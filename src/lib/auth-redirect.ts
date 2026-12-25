export type AppRole = "CUSTOMER" | "OPERATOR" | "ADMIN";

export const CUSTOMER_PICKUP_PATH = "/dashboard/requests/new";

const DASHBOARD_BY_ROLE: Record<AppRole, string> = {
  CUSTOMER: "/dashboard",
  OPERATOR: "/operator/dashboard",
  ADMIN: "/admin/dashboard",
};

const ROLE_PREFIXES: Record<AppRole, readonly string[]> = {
  CUSTOMER: ["/dashboard", "/payment"],
  OPERATOR: ["/operator"],
  ADMIN: ["/admin"],
};

const BLOCKED_REDIRECT_PATHS = ["/login", "/register"];

const isRole = (value: string | null | undefined): value is AppRole =>
  value === "CUSTOMER" || value === "OPERATOR" || value === "ADMIN";

export const getDashboardPath = (role?: string | null): string =>
  isRole(role) ? DASHBOARD_BY_ROLE[role] : DASHBOARD_BY_ROLE.CUSTOMER;

const matchesPrefix = (path: string, prefix: string): boolean =>
  path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`);

/**
 * Accepts only same-origin, absolute-path redirects. Rejects protocol-relative
 * URLs, backslashes, control characters, external origins, auth pages (loop
 * prevention), API routes and Next.js internals.
 */
export const getSafeRedirect = (value: string | null | undefined): string | null => {
  if (!value) return null;

  const candidate = value.trim();
  if (!candidate || candidate.length > 2048) return null;
  if (!candidate.startsWith("/") || candidate.startsWith("//")) return null;
  if (candidate.includes("\\") || /[\u0000-\u001f\u007f]/.test(candidate)) return null;

  try {
    const base = "http://ecocycle.local";
    const parsed = new URL(candidate, base);
    if (parsed.origin !== base) return null;

    const pathname = parsed.pathname;
    if (BLOCKED_REDIRECT_PATHS.some((blocked) => matchesPrefix(pathname, blocked))) return null;
    if (matchesPrefix(pathname, "/api") || pathname.startsWith("/_next")) return null;

    return `${pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
};

/**
 * Role-aware post-authentication destination. A requested redirect is honored
 * only when it points inside the authenticated role's own area. Everyone else
 * lands on their role dashboard, so admins/operators are never sent to the
 * customer request form.
 */
export const getPostAuthDestination = (role: string | null | undefined, requested?: string | null): string => {
  if (!isRole(role)) return DASHBOARD_BY_ROLE.CUSTOMER;

  const safe = getSafeRedirect(requested);
  if (safe) {
    const allowed = ROLE_PREFIXES[role].some((prefix) => matchesPrefix(safe, prefix));
    if (allowed) return safe;
  }

  return DASHBOARD_BY_ROLE[role];
};

export const getLoginHref = (next?: string | null): string => {
  const safe = getSafeRedirect(next);
  return safe ? `/login?next=${encodeURIComponent(safe)}` : "/login";
};

export const getRegisterHref = (next?: string | null): string => {
  const safe = getSafeRedirect(next);
  return safe ? `/register?next=${encodeURIComponent(safe)}` : "/register";
};

export const getPickupLoginHref = (): string => getLoginHref(CUSTOMER_PICKUP_PATH);

/**
 * Where the shared "Request Waste Pickup" CTA sends an authenticated user.
 * Only customers may open the request form; staff are routed to their portal.
 */
export const getPickupDestination = (role: string | null | undefined): string => {
  if (role === "CUSTOMER") return CUSTOMER_PICKUP_PATH;
  return getDashboardPath(role);
};

export const getPickupCallbackPath = (): string => CUSTOMER_PICKUP_PATH;
