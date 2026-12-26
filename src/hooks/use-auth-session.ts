"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { getLoginHref } from "@/lib/auth-redirect";
import { deriveAuthState, resolveRoleDestination, type AppRole } from "@/lib/auth-state";
import { logAuthEvent } from "@/lib/auth-diagnostics";
import {
  clearAuthTokenCache,
  registerSessionRefetch,
  resetSessionRecovery,
  scheduleSessionRecovery,
  setAuthSubject,
} from "@/lib/auth-runtime";
import { clearCustomerResourceCache } from "@/hooks/use-customer-resource";
import { clearProfileUpdate } from "@/lib/profile-sync";

/**
 * Three-state authentication hook (loading / authenticated / unauthenticated).
 *
 * Built on Better Auth's shared session atom via `authClient.useSession()`.
 * - Keeps the token cache aligned with the current user.
 * - Recovers from transient session-fetch failures with bounded retries.
 * - Never redirects; route guards decide redirects only on conclusive state.
 */
export function useAuthSession() {
  const snapshot = authClient.useSession();
  const state = deriveAuthState(snapshot);
  const { refetch, isRefetching } = snapshot;
  const lastLoggedKeyRef = useRef("");
  const previousUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    registerSessionRefetch(refetch);
  }, [refetch]);

  useEffect(() => {
    setAuthSubject(state.userId);
    if (state.status === "unauthenticated") {
      clearAuthTokenCache();
      clearCustomerResourceCache();
      clearProfileUpdate();
      previousUserIdRef.current = null;
    } else if (state.status === "authenticated") {
      if (
        previousUserIdRef.current &&
        state.userId &&
        previousUserIdRef.current !== state.userId
      ) {
        clearCustomerResourceCache();
        clearProfileUpdate();
      }
      previousUserIdRef.current = state.userId ?? null;
    }
  }, [state.userId, state.status]);

  useEffect(() => {
    if (state.status === "loading" && state.reason === "transient-error" && !isRefetching) {
      scheduleSessionRecovery();
    } else if (state.status !== "loading") {
      resetSessionRecovery();
    }
  }, [state.status, state.reason, isRefetching]);

  const logKey = `${state.status}:${state.reason}:${state.role ?? ""}`;
  useEffect(() => {
    if (lastLoggedKeyRef.current === logKey) return;
    lastLoggedKeyRef.current = logKey;
    logAuthEvent("session_state", {
      status: state.status,
      reason: state.reason,
      role: state.role ?? undefined,
    });
  }, [logKey, state.status, state.reason, state.role]);

  return {
    ...state,
    session: state.status === "authenticated" ? snapshot.data : null,
    isRefetching,
    refetch,
  };
}

let lastRedirect: { from: string; href: string; at: number } | null = null;

const REDIRECT_DEDUPE_MS = 1500;
/**
 * A clean "no session" response can be briefly stale right after sign-in,
 * because Better Auth updates its shared session atom via a short signal
 * round-trip. Waiting a beat before redirecting lets that update land and
 * avoids bouncing a freshly signed-in user back to /login.
 */
const SESSION_ABSENT_GRACE_MS = 300;

const shouldSkipRedirect = (from: string, href: string): boolean => {
  if (!lastRedirect) return false;
  if (lastRedirect.from !== from || lastRedirect.href !== href) return false;
  return Date.now() - lastRedirect.at < REDIRECT_DEDUPE_MS;
};

/**
 * Route guard for role dashboards.
 *
 * - loading: never redirects (caller renders a loading skeleton)
 * - unauthenticated: redirects once to /login with a safe `next` deep link
 * - authenticated with the wrong role: redirects to the user's own dashboard
 *   (or /access-denied for unknown roles) instead of /login
 */
export function useRoleGuard(requiredRole: AppRole) {
  const auth = useAuthSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (auth.status === "loading") return;

    if (auth.status === "unauthenticated") {
      const redirectToLogin = () => {
        const search = typeof window !== "undefined" ? window.location.search : "";
        const href = getLoginHref(`${pathname}${search}`);
        if (shouldSkipRedirect(pathname, href)) return;
        lastRedirect = { from: pathname, href, at: Date.now() };
        logAuthEvent("guard_redirect", {
          reason: auth.reason,
          route: pathname,
          target: "/login",
        });
        router.replace(href);
      };

      // 401 is an explicit rejection: redirect immediately. A clean empty
      // response gets a short grace window for an in-flight session update.
      if (auth.reason === "unauthorized") {
        redirectToLogin();
        return;
      }

      const timer = setTimeout(redirectToLogin, SESSION_ABSENT_GRACE_MS);
      return () => clearTimeout(timer);
    }

    const destination = resolveRoleDestination(auth.role, requiredRole);
    if (!destination) return;
    if (shouldSkipRedirect(pathname, destination)) return;
    lastRedirect = { from: pathname, href: destination, at: Date.now() };
    logAuthEvent("guard_redirect", {
      reason: "role_mismatch",
      role: auth.role ?? undefined,
      route: pathname,
      target: destination,
    });
    router.replace(destination);
  }, [auth.status, auth.role, auth.reason, pathname, requiredRole, router]);

  return auth;
}
