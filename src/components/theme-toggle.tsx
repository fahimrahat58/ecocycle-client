"use client";

import { useCallback, useSyncExternalStore } from "react";
import { Icons } from "@/components/ui/icons";

const STORAGE_KEY = "ecocycle-theme";
const THEME_EVENT = "ecocycle-theme-change";

function subscribe(onStoreChange: () => void): () => void {
  const handleStorage = (event: StorageEvent) => {
    if (event.key && event.key !== STORAGE_KEY) return;
    const dark = event.key === STORAGE_KEY && event.newValue === "dark";
    document.documentElement.classList.toggle("dark", dark);
    onStoreChange();
  };
  window.addEventListener(THEME_EVENT, onStoreChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(THEME_EVENT, onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}

function getSnapshot(): boolean {
  return document.documentElement.classList.contains("dark");
}

function getServerSnapshot(): boolean {
  return false;
}

export function ThemeToggle() {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggleTheme = useCallback(() => {
    const root = document.documentElement;
    const nextDark = !root.classList.contains("dark");
    root.classList.toggle("dark", nextDark);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextDark ? "dark" : "light");
    } catch {
      // Theme still applies for the session if storage is unavailable.
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      aria-pressed={isDark}
      data-theme-toggle
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-white text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
    >
      {isDark ? <Icons.sun size={19} /> : <Icons.moon size={19} />}
    </button>
  );
}
