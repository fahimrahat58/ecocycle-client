import path from "node:path";
import type { NextConfig } from "next";

const PRODUCTION_API_ORIGIN = "https://ecocycle-server-omega.vercel.app";

/**
 * Origin of the backend API the browser talks to (`src/lib/api.ts`). In
 * production this is the configured `NEXT_PUBLIC_API_URL`; when unset (or
 * invalid) we fall back to the known production API origin. Keeping this in
 * `connect-src` lets the policy be identical in production while still
 * allowing a local production-mode run pointed at a localhost API.
 */
function resolveApiConnectOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw) return PRODUCTION_API_ORIGIN;
  try {
    const url = new URL(raw);
    if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
  } catch {
    // fall through to the production origin
  }
  return PRODUCTION_API_ORIGIN;
}

const API_CONNECT_ORIGIN = resolveApiConnectOrigin();

/**
 * React's development build relies on `eval()` for debugging features
 * (component stacks, hook names, fast refresh). Without `'unsafe-eval'` in
 * `script-src` the browser blocks those calls and logs "eval() is not
 * supported in this environment". The relaxation applies to `next dev` only;
 * `next build` inlines `NODE_ENV === "production"`, so the emitted production
 * policy never contains `'unsafe-eval'`.
 */
const IS_DEVELOPMENT = process.env.NODE_ENV !== "production";

/**
 * Content-Security-Policy for the app.
 *
 * Next.js inlines its hydration/RSC payload data in <script> tags, so
 * `script-src` keeps `'unsafe-inline'` (a nonce-based policy would require a
 * request-time proxy on every route and would conflict with static prerender
 * / cacheComponents). Everything else is locked down: scripts only from the
 * app origin, images only from self + data/blob + the image CDNs that are
 * actually rendered (Unsplash placeholders, Cloudinary uploads), connections
 * only to the app origin and the API, frames only for Stripe Checkout
 * (redirect flow). Google OAuth is a full-page redirect, not an embedded
 * resource, so it needs no extra CSP directive.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${IS_DEVELOPMENT ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://images.unsplash.com https://res.cloudinary.com",
  "font-src 'self' data:",
  `connect-src 'self' ${API_CONNECT_ORIGIN}`,
  "frame-src 'self' https://checkout.stripe.com",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Apply to every route (pages, static assets, API routes).
        source: "/(.*)",
        headers: SECURITY_HEADERS,
      },
    ];
  },
  async redirects() {
    return [
      // Assignment-specified route aliases.
      { source: "/dashboard/request-pickup", destination: "/dashboard/requests/new", permanent: false },
      { source: "/admin/categories", destination: "/admin/dashboard/categories", permanent: false },
      { source: "/admin/areas", destination: "/admin/dashboard/service-areas", permanent: false },
      { source: "/admin/requests", destination: "/admin/dashboard/requests", permanent: false },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    // Pin the workspace root to this project so a stray lockfile in a parent
    // directory cannot cause Turbopack to infer the wrong project root.
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
