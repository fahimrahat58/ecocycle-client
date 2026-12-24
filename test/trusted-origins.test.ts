import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assertNoWildcardTrustedOriginEnv,
  isTrustedOrigin,
  normalizeOrigin,
  resolveTrustedOrigins,
} from "../src/lib/trusted-origins";

const PRODUCTION_URL = "https://ecocycle-client-jet.vercel.app";
const APPROVED_PREVIEW_URL = "https://ecocycle-git-main-example.vercel.app";
const ATTACKER_PREVIEW_URL = "https://attacker-project.vercel.app";

const env = {
  BETTER_AUTH_URL: PRODUCTION_URL,
  NEXT_PUBLIC_BETTER_AUTH_URL: PRODUCTION_URL,
  NEXT_PUBLIC_APP_URL: PRODUCTION_URL,
  ECOCYCLE_TRUSTED_ORIGINS: `${APPROVED_PREVIEW_URL}, https://preview.example.com/`,
};

test("B-06: explicit production and approved preview origins are allowed", () => {
  const origins = resolveTrustedOrigins(env);
  assert.ok(origins.includes(PRODUCTION_URL));
  assert.ok(origins.includes(APPROVED_PREVIEW_URL));
  assert.ok(origins.includes("https://preview.example.com"));
  assert.equal(isTrustedOrigin(PRODUCTION_URL, env), true);
  assert.equal(isTrustedOrigin(APPROVED_PREVIEW_URL, env), true);
});

test("B-06: localhost development origins are preserved", () => {
  const origins = resolveTrustedOrigins(env);
  for (const origin of [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
  ]) {
    assert.ok(origins.includes(origin), `${origin} should be trusted`);
    assert.equal(isTrustedOrigin(origin, env), true);
  }
});

test("B-06: broad Vercel wildcard and unapproved Vercel origins are denied", () => {
  const origins = resolveTrustedOrigins({ ...env, ECOCYCLE_TRUSTED_ORIGINS: "https://*.vercel.app" });
  assert.equal(origins.includes("https://*.vercel.app"), false);
  assert.equal(isTrustedOrigin(ATTACKER_PREVIEW_URL, env), false);
  assert.equal(isTrustedOrigin("https://evil.example.com", env), false);
  assert.equal(isTrustedOrigin("https://*.vercel.app", env), false);
});

test("B-06: normalizeOrigin rejects wildcards, paths, userinfo and non-http protocols", () => {
  assert.equal(normalizeOrigin("https://*.vercel.app"), null);
  assert.equal(normalizeOrigin("https://example.com/path"), null);
  assert.equal(normalizeOrigin("https://user:pass@example.com"), null);
  assert.equal(normalizeOrigin("javascript:alert(1)"), null);
  assert.equal(normalizeOrigin("https://example.com?token=abc"), null);
  assert.equal(normalizeOrigin(PRODUCTION_URL), PRODUCTION_URL);
  assert.equal(normalizeOrigin(`${PRODUCTION_URL}/`), PRODUCTION_URL);
});

test("B-06: VERCEL_URL is not auto-trusted without explicit configuration", () => {
  const vercelOnly = {
    VERCEL: "1",
    VERCEL_URL: "attacker-preview.vercel.app",
    VERCEL_PROJECT_PRODUCTION_URL: PRODUCTION_URL.replace("https://", ""),
  };
  assert.equal(isTrustedOrigin("https://attacker-preview.vercel.app", vercelOnly), false);
  assert.equal(isTrustedOrigin(PRODUCTION_URL, vercelOnly), false);
});

test("B-06: Better Auth raw wildcard env is rejected at startup", () => {
  assert.doesNotThrow(() =>
    assertNoWildcardTrustedOriginEnv({
      BETTER_AUTH_TRUSTED_ORIGINS: `${PRODUCTION_URL},${APPROVED_PREVIEW_URL}`,
    }),
  );
  assert.throws(
    () =>
      assertNoWildcardTrustedOriginEnv({
        BETTER_AUTH_TRUSTED_ORIGINS: "https://*.vercel.app",
      }),
    /exact origins only/,
  );
});
