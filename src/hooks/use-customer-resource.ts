"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { ApiRequestError, getApiMessage } from "@/lib/api";

const currentPath = (): string =>
  typeof window === "undefined" ? "" : window.location.pathname;

const routeListeners = new Set<() => void>();
let observedPath = "";
let routeObserverInstalled = false;

/**
 * Detects client-side route changes (including navigations back to routes the
 * App Router keeps mounted but hidden) so cached resources can revalidate on
 * navigation without a full page reload.
 */
const installRouteObserver = (): void => {
  if (routeObserverInstalled || typeof window === "undefined") return;
  routeObserverInstalled = true;
  observedPath = currentPath();

  const notify = () => {
    const next = currentPath();
    if (next === observedPath) return;
    observedPath = next;
    for (const listener of routeListeners) listener();
  };

  const wrap = (method: "pushState" | "replaceState") => {
    const original = window.history[method];
    window.history[method] = function (
      this: History,
      ...args: Parameters<History["pushState"]>
    ) {
      const result = original.apply(this, args);
      notify();
      return result;
    } as History["pushState"];
  };

  wrap("pushState");
  wrap("replaceState");
  window.addEventListener("popstate", notify);
};

export interface CustomerResourceState<T> {
  status: "idle" | "loading" | "success" | "error";
  data?: T;
  error?: string;
}

interface ResourceEntry<T> {
  state: CustomerResourceState<T>;
  listeners: Set<() => void>;
  loader: (() => Promise<T>) | null;
  activeRequest: number;
  inFlight: Promise<void> | null;
  stale: boolean;
  /**
   * Set when a refresh is requested while a request is already in flight
   * (for example a mutation finishes during a background revalidation).
   * The current request may carry pre-mutation data, so exactly one follow-up
   * request is queued after it settles.
   */
  pendingRevalidate: boolean;
  /** Route path at the time the current snapshot was requested. */
  routePath: string;
  /**
   * True when the last completed load ran while the auth session was still
   * resolving. The request never reached the API, so the snapshot must not be
   * treated as the resource's real result; consumers retry as soon as their
   * loader (which closes over the current session state) is re-subscribed.
   */
  awaitingAuth: boolean;
}

const IDLE_STATE: CustomerResourceState<never> = { status: "idle" };
const LOADING_STATE: CustomerResourceState<never> = { status: "loading" };
const entries = new Map<string, ResourceEntry<unknown>>();

const getEntry = <T,>(key: string): ResourceEntry<T> => {
  let entry = entries.get(key);

  if (!entry) {
    entry = {
      state: LOADING_STATE as CustomerResourceState<unknown>,
      listeners: new Set<() => void>(),
      loader: null,
      activeRequest: 0,
      inFlight: null,
      stale: false,
      pendingRevalidate: false,
      routePath: currentPath(),
      awaitingAuth: false,
    };
    entries.set(key, entry);
  }

  return entry as ResourceEntry<T>;
};

const commit = <T,>(
  entry: ResourceEntry<T>,
  state: CustomerResourceState<T>,
): void => {
  entry.state = state;

  for (const listener of entry.listeners) {
    listener();
  }
};

const runLoader = <T,>(
  entry: ResourceEntry<T>,
  background = false,
): Promise<void> => {
  if (entry.inFlight) {
    return entry.inFlight;
  }

  const loader = entry.loader;

  if (!loader) {
    const state: CustomerResourceState<T> = {
      status: "error",
      error: "No data loader is available.",
    };
    commit(entry, state);
    return Promise.resolve();
  }

  const requestId = entry.activeRequest + 1;
  entry.activeRequest = requestId;
  entry.stale = false;
  entry.pendingRevalidate = false;
  entry.routePath = currentPath();

  if (!background) {
    commit(entry, { status: "loading" });
  }

  entry.inFlight = (async () => {
    try {
      const data = await loader();

      if (requestId === entry.activeRequest) {
        entry.awaitingAuth = false;
        commit(entry, { status: "success", data });
      }
    } catch (error) {
      if (requestId === entry.activeRequest) {
        // The auth session was still resolving when this load ran. The
        // request never reached the API, so keep the snapshot in its loading
        // state (never cache the synthetic failure) and let the next
        // subscribe with an authenticated loader retry immediately.
        if (error instanceof ApiRequestError && error.code === "AUTH_LOADING") {
          entry.awaitingAuth = true;
          commit(entry, { status: "loading" });
        } else if (!background) {
          entry.awaitingAuth = false;
          commit(entry, {
            status: "error",
            error: getApiMessage(error),
          });
        }
      }
      // Background revalidation failures preserve the existing snapshot.
    } finally {
      if (requestId === entry.activeRequest) {
        entry.inFlight = null;
        if (entry.awaitingAuth && entry.listeners.size > 0 && entry.loader) {
          // The loader captured here may predate the authenticated session.
          // A new consumer subscribed with a fresh loader while this request
          // was in flight, so give it one immediate retry with the current
          // loader. If that loader is still unauthenticated it fails with
          // AUTH_LOADING again (bounded to one retry per in-flight rejection),
          // and the next subscribe after the session resolves retries again.
          entry.awaitingAuth = false;
          void runLoader(entry, hasData(entry));
        } else if (entry.pendingRevalidate && entry.listeners.size > 0 && entry.loader) {
          // A refresh was requested while this request was in flight. Run one
          // follow-up request so post-mutation data replaces the stale snapshot.
          entry.pendingRevalidate = false;
          void runLoader(entry, hasData(entry));
        }
      }
    }
  })();

  return entry.inFlight;
};

const hasData = <T,>(entry: ResourceEntry<T>): boolean =>
  entry.state.status === "success" && typeof entry.state.data !== "undefined";

/**
 * Marks an entry stale and refreshes it if it has active consumers. When the
 * entry is unmounted it stays cached (so the next mount renders immediately)
 * and is revalidated on mount. If a request is already in flight, one
 * follow-up request is queued instead of firing duplicate parallel requests.
 */
const refreshEntry = (entry: ResourceEntry<unknown>): Promise<void> => {
  entry.stale = true;
  if (!entry.loader || entry.listeners.size === 0) return Promise.resolve();
  if (entry.inFlight) {
    entry.pendingRevalidate = true;
    return entry.inFlight;
  }
  return runLoader(entry, hasData(entry));
};

const invalidateEntry = (entry: ResourceEntry<unknown>): void => {
  entry.stale = true;
  entry.activeRequest += 1;
  entry.inFlight = null;
  entry.pendingRevalidate = false;
  entry.awaitingAuth = false;
  if (entry.listeners.size > 0 && entry.loader) {
    void runLoader(entry, hasData(entry));
    return;
  }
  if (entry.listeners.size > 0) {
    commit(entry, { status: "loading" } as CustomerResourceState<unknown>);
  }
};

const matchesAnyPrefix = (key: string, prefixes: string[]): boolean =>
  prefixes.some((prefix) => key.startsWith(prefix));

export function useCustomerResource<T>(
  key: string,
  loader: () => Promise<T>,
  enabled = true,
  revalidateOnMount = true,
): {
  state: CustomerResourceState<T>;
  refetch: () => Promise<void>;
  setData: (data: T) => void;
} {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!enabled) {
        return () => undefined;
      }

      const entry = getEntry<T>(key);
      entry.loader = loader;
      entry.listeners.add(onStoreChange);

      if (entry.state.status === "loading" && !entry.inFlight) {
        void runLoader(entry);
      } else if (
        !entry.inFlight &&
        (entry.awaitingAuth ||
          (revalidateOnMount &&
            (entry.state.status === "success" || entry.state.status === "error" || entry.stale)))
      ) {
        // A load that ran before the session resolved never reached the API;
        // the loader captured here closes over the current auth state, so
        // retry right away. Otherwise revalidate in the background when we
        // already have data, so navigation back to a page shows fresh data
        // without a loading flash.
        void runLoader(entry, hasData(entry));
      } else if (entry.stale && entry.inFlight) {
        entry.pendingRevalidate = true;
      }

      return () => {
        entry.listeners.delete(onStoreChange);
      };
    },
    [enabled, key, loader, revalidateOnMount],
  );

  // The App Router keeps previously visited routes mounted but hidden, so a
  // client-side navigation back does not remount consumers or fire `focus`.
  // Revalidate mounted resources on route changes and whenever a consumer's
  // effect is re-established after being hidden, so returning to a page shows
  // data changed by other sessions without a manual refresh.
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    installRouteObserver();

    const entry = getEntry<T>(key);
    entry.loader = loader;

    const revalidateIfActive = () => {
      if (entry.listeners.size === 0) return;
      // An in-flight request already reflects the latest server state; only
      // mutation-driven refreshes queue a follow-up behind it.
      if (entry.inFlight) return;
      // Keep existing data visible during focus/reconnect/navigation revalidation.
      void runLoader(entry, hasData(entry));
    };

    const onRouteChange = () => revalidateIfActive();
    const onFocus = () => revalidateIfActive();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") revalidateIfActive();
    };
    const onOnline = () => revalidateIfActive();

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onOnline);
    routeListeners.add(onRouteChange);

    // Revalidate when a route that was previously hidden becomes visible
    // again (the snapshot was requested on another path). The first mount
    // (routePath === "") is handled by the subscribe branch.
    if (entry.routePath !== "" && entry.routePath !== currentPath()) {
      revalidateIfActive();
    }

    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onOnline);
      routeListeners.delete(onRouteChange);
    };
  }, [enabled, key, loader]);

  const getSnapshot = useCallback(
    (): CustomerResourceState<T> =>
      (enabled
        ? getEntry<T>(key).state
        : (IDLE_STATE as CustomerResourceState<T>)),
    [enabled, key],
  );

  const getServerSnapshot = useCallback(
    (): CustomerResourceState<T> =>
      (enabled
        ? (LOADING_STATE as CustomerResourceState<T>)
        : (IDLE_STATE as CustomerResourceState<T>)),
    [enabled],
  );

  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const refetch = useCallback(async (): Promise<void> => {
    if (!enabled) {
      return;
    }

    const entry = getEntry<T>(key);
    entry.loader = loader;

    if (entry.inFlight) {
      // A mutation may have requested fresh data while this request was
      // running. Await the queued follow-up so callers observe fresh data.
      if (entry.pendingRevalidate) {
        const current = entry.inFlight;
        await current;
        return entry.inFlight ?? Promise.resolve();
      }
      return entry.inFlight;
    }

    await runLoader(entry, hasData(entry));
  }, [enabled, key, loader]);

  /**
   * Replaces the cached snapshot immediately with data returned by a mutation
   * (e.g. an updated profile), so consumers render the confirmed server state
   * without a loading flash.
   */
  const setData = useCallback(
    (data: T): void => {
      if (!enabled) return;
      const entry = getEntry<T>(key);
      entry.loader = loader;
      entry.activeRequest += 1;
      entry.inFlight = null;
      entry.stale = false;
      entry.pendingRevalidate = false;
      entry.awaitingAuth = false;
      commit(entry, { status: "success", data });
    },
    [enabled, key, loader],
  );

  return { state, refetch, setData };
}

/**
 * Refreshes a cached resource by key after a mutation. If the resource is
 * currently mounted, it revalidates in the background (keeping existing data).
 * If not mounted, it is marked stale so the next mount fetches fresh data.
 */
export function refreshCustomerResource(key: string): Promise<void> {
  const entry = entries.get(key);
  if (!entry) return Promise.resolve();
  return refreshEntry(entry);
}

/**
 * Drops cached data for a key so the next mount performs a real load.
 * Mounted consumers are refreshed in the background when possible.
 */
export function invalidateCustomerResource(key: string): void {
  const entry = entries.get(key);
  if (!entry) return;
  invalidateEntry(entry);
  if (entry.listeners.size === 0) {
    entries.delete(key);
  }
}

export function refreshCustomerResourcesByPrefix(prefix: string): void {
  for (const [key, entry] of entries) {
    if (!key.startsWith(prefix) || !entry.loader) continue;
    void refreshEntry(entry);
  }
}

export function invalidateCustomerResourcesByPrefix(prefix: string): void {
  for (const [key, entry] of entries) {
    if (!key.startsWith(prefix)) continue;
    invalidateEntry(entry);
    if (entry.listeners.size === 0) {
      entries.delete(key);
    }
  }
}

export function invalidateCustomerResources(prefixes: string[]): void {
  for (const [key, entry] of entries) {
    if (!matchesAnyPrefix(key, prefixes)) continue;
    invalidateEntry(entry);
    if (entry.listeners.size === 0) {
      entries.delete(key);
    }
  }
}

export function refreshCustomerResources(prefixes: string[]): void {
  const uniquePrefixes = Array.from(new Set(prefixes));
  for (const [key, entry] of entries) {
    if (!matchesAnyPrefix(key, uniquePrefixes) || !entry.loader) continue;
    void refreshEntry(entry);
  }
}

/**
 * Clears all cached resource data. Used on logout/account switch to prevent
 * cross-user data leakage.
 */
export function clearCustomerResourceCache(): void {
  for (const [, entry] of entries) {
    entry.activeRequest += 1;
    entry.inFlight = null;
    entry.stale = true;
    entry.pendingRevalidate = false;
    entry.awaitingAuth = false;
    entry.loader = null;
    if (entry.listeners.size > 0) {
      commit(entry, { status: "idle" } as CustomerResourceState<unknown>);
    }
  }
  entries.clear();
}
