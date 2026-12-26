"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { getApiMessage } from "@/lib/api";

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

  if (!background) {
    commit(entry, { status: "loading" });
  }

  entry.inFlight = (async () => {
    try {
      const data = await loader();

      if (requestId === entry.activeRequest) {
        commit(entry, { status: "success", data });
      }
    } catch (error) {
      if (requestId === entry.activeRequest && !background) {
        commit(entry, {
          status: "error",
          error: getApiMessage(error),
        });
      }
      // Background revalidation failures preserve the existing snapshot.
    } finally {
      if (requestId === entry.activeRequest) {
        entry.inFlight = null;
      }
    }
  })();

  return entry.inFlight;
};

const hasData = <T,>(entry: ResourceEntry<T>): boolean =>
  entry.state.status === "success" && typeof entry.state.data !== "undefined";

const revalidateEntry = (entry: ResourceEntry<unknown>, force = false): Promise<void> => {
  if (!entry.loader) return Promise.resolve();
  if (entry.inFlight) return entry.inFlight;
  if (!force && !entry.stale && entry.state.status === "success") return Promise.resolve();
  return runLoader(entry, hasData(entry));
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
        revalidateOnMount &&
        !entry.inFlight &&
        (entry.state.status === "success" || entry.state.status === "error" || entry.stale)
      ) {
        // Revalidate in the background when we already have data, so navigation
        // back to a page shows fresh data without a loading flash.
        void runLoader(entry, hasData(entry));
      }

      return () => {
        entry.listeners.delete(onStoreChange);
      };
    },
    [enabled, key, loader, revalidateOnMount],
  );

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const revalidateIfActive = () => {
      const entry = getEntry<T>(key);
      entry.loader = loader;
      if (entry.listeners.size === 0 || entry.inFlight) return;
      // Keep existing data visible during focus/reconnect revalidation.
      void runLoader(entry, hasData(entry));
    };

    const onFocus = () => revalidateIfActive();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") revalidateIfActive();
    };
    const onOnline = () => revalidateIfActive();

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("online", onOnline);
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
  if (!entry || !entry.loader) return Promise.resolve();
  entry.stale = true;
  if (entry.listeners.size === 0) return Promise.resolve();
  return runLoader(entry, hasData(entry));
}

/**
 * Drops cached data for a key so the next mount performs a real load.
 * Mounted consumers are refreshed in the background when possible.
 */
export function invalidateCustomerResource(key: string): void {
  const entry = entries.get(key);
  if (!entry) return;
  entry.stale = true;
  entry.activeRequest += 1;
  entry.inFlight = null;
  if (entry.listeners.size > 0 && entry.loader) {
    void runLoader(entry, hasData(entry));
    return;
  }
  if (entry.listeners.size > 0) {
    commit(entry, { status: "loading" } as CustomerResourceState<unknown>);
    return;
  }
  entries.delete(key);
}

export function refreshCustomerResourcesByPrefix(prefix: string): void {
  for (const [key, entry] of entries) {
    if (!key.startsWith(prefix) || !entry.loader) continue;
    entry.stale = true;
    if (entry.listeners.size > 0) {
      void runLoader(entry, hasData(entry));
    }
  }
}

export function invalidateCustomerResourcesByPrefix(prefix: string): void {
  for (const [key, entry] of entries) {
    if (!key.startsWith(prefix)) continue;
    entry.stale = true;
    entry.activeRequest += 1;
    entry.inFlight = null;
    if (entry.listeners.size > 0 && entry.loader) {
      void runLoader(entry, hasData(entry));
      continue;
    }
    if (entry.listeners.size > 0) {
      commit(entry, { status: "loading" } as CustomerResourceState<unknown>);
      continue;
    }
    entries.delete(key);
  }
}

export function invalidateCustomerResources(prefixes: string[]): void {
  for (const [key, entry] of entries) {
    if (!matchesAnyPrefix(key, prefixes)) continue;
    entry.stale = true;
    entry.activeRequest += 1;
    entry.inFlight = null;
    if (entry.listeners.size > 0 && entry.loader) {
      void runLoader(entry, hasData(entry));
      continue;
    }
    if (entry.listeners.size > 0) {
      commit(entry, { status: "loading" } as CustomerResourceState<unknown>);
      continue;
    }
    entries.delete(key);
  }
}

export function refreshCustomerResources(prefixes: string[]): void {
  for (const [key, entry] of entries) {
    if (!matchesAnyPrefix(key, prefixes) || !entry.loader) continue;
    entry.stale = true;
    if (entry.listeners.size > 0) {
      void runLoader(entry, hasData(entry));
    }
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
    entry.loader = null;
    if (entry.listeners.size > 0) {
      commit(entry, { status: "idle" } as CustomerResourceState<unknown>);
    }
  }
  entries.clear();
}
