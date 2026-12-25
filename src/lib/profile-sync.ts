"use client";

import { useEffect, useSyncExternalStore } from "react";
import { requestSessionRecheck } from "./auth-runtime";

/**
 * Keeps the navbar/sidebar identity in sync immediately after a successful
 * profile update.
 *
 * The backend persists the change and returns the updated profile. We publish
 * that snapshot to a tiny shared store (so every avatar/name updates on the
 * same tick) and ask Better Auth to re-read the session so the shared session
 * atom catches up. When the refreshed session already matches the snapshot the
 * override is dropped; if the session refresh fails, the override keeps the
 * UI consistent with the data that was just saved.
 */

export interface ProfileUpdateSnapshot {
  userId: string;
  name: string;
  image: string | null;
}

let current: ProfileUpdateSnapshot | null = null;
const listeners = new Set<() => void>();

const emit = (): void => {
  for (const listener of listeners) listener();
};

export function publishProfileUpdate(snapshot: ProfileUpdateSnapshot): void {
  current = snapshot;
  emit();
  requestSessionRecheck();
}

export function clearProfileUpdate(): void {
  if (current === null) return;
  current = null;
  emit();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getSnapshot = (): ProfileUpdateSnapshot | null => current;
const getServerSnapshot = (): ProfileUpdateSnapshot | null => null;

export interface ProfileIdentityUser {
  id?: string | null;
  name?: string | null;
  image?: string | null;
}

export function useEffectiveProfile(
  user: ProfileIdentityUser | null | undefined,
): { name: string; image: string | null } {
  const update = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const active = user?.id && update && update.userId === user.id ? update : null;

  useEffect(() => {
    if (!active) return;
    const nameMatches = (user?.name ?? null) === active.name;
    const imageMatches = (user?.image ?? null) === active.image;
    if (nameMatches && imageMatches) {
      clearProfileUpdate();
    }
  }, [active, user?.name, user?.image]);

  if (active) {
    return { name: active.name, image: active.image };
  }

  return { name: user?.name ?? "", image: user?.image ?? null };
}
