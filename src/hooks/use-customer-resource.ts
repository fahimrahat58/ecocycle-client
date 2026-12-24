"use client";

import { useCallback, useSyncExternalStore } from "react";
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
    } finally {
      if (requestId === entry.activeRequest) {
        entry.inFlight = null;
      }
    }
  })();

  return entry.inFlight;
};

export function useCustomerResource<T>(
  key: string,
  loader: () => Promise<T>,
  enabled = true,
  revalidateOnMount = false,
): {
  state: CustomerResourceState<T>;
  refetch: () => Promise<void>;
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
        entry.state.status !== "loading" &&
        !entry.inFlight
      ) {
        void runLoader(entry, true);
      }

      return () => {
        entry.listeners.delete(onStoreChange);
      };
    },
    [enabled, key, loader, revalidateOnMount],
  );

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
      return;
    }

    await runLoader(entry);
  }, [enabled, key, loader]);

  return { state, refetch };
}
