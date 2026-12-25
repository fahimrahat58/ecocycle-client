"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icons } from "@/components/ui/icons";
import { PRESS_TRANSITION } from "@/components/motion/app-motion";

export type ToastVariant = "success" | "error" | "info";

export interface ToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

interface ToastRecord {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  duration: number;
}

interface ToastContextValue {
  toast: (options: ToastOptions) => string | null;
  success: (title: string, description?: string) => string | null;
  error: (title: string, description?: string) => string | null;
  info: (title: string, description?: string) => string | null;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const MAX_TOASTS = 4;
const DEFAULT_DURATION = 4500;
const ERROR_DURATION = 6500;

const VARIANT_STYLES: Record<ToastVariant, { container: string; icon: string; title: string; description: string }> = {
  success: {
    container: "border-emerald-200 bg-white",
    icon: "bg-emerald-50 text-emerald-700",
    title: "text-[var(--foreground)]",
    description: "text-[var(--muted)]",
  },
  error: {
    container: "border-red-200 bg-white",
    icon: "bg-red-50 text-red-700",
    title: "text-red-900",
    description: "text-red-700/85",
  },
  info: {
    container: "border-[var(--border-strong)] bg-white",
    icon: "bg-[var(--primary-soft)] text-[var(--primary)]",
    title: "text-[var(--foreground)]",
    description: "text-[var(--muted)]",
  },
};

function ToastIcon({ variant }: { variant: ToastVariant }) {
  if (variant === "success") return <Icons.checkCircle size={18} />;
  if (variant === "error") return <Icons.info size={18} />;
  return <Icons.info size={18} />;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const toastsRef = useRef<ToastRecord[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const counter = useRef(0);

  const clearTimer = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const dismiss = useCallback(
    (id: string) => {
      clearTimer(id);
      const next = toastsRef.current.filter((item) => item.id !== id);
      toastsRef.current = next;
      setToasts(next);
    },
    [clearTimer],
  );

  const toast = useCallback(
    (options: ToastOptions): string | null => {
      const variant = options.variant ?? "info";
      const title = options.title.trim();
      const description = options.description?.trim() || undefined;

      if (!title) return null;

      // Deduplicate identical active toasts so rapid double-clicks never stack messages.
      const duplicate = toastsRef.current.find(
        (item) => item.variant === variant && item.title === title && item.description === description,
      );
      if (duplicate) return duplicate.id;

      counter.current += 1;
      const id = `toast-${Date.now()}-${counter.current}`;
      const duration = options.duration ?? (variant === "error" ? ERROR_DURATION : DEFAULT_DURATION);
      const next = [...toastsRef.current, { id, title, description, variant, duration }];

      // If the limit is exceeded, clear the evicted toast's timer too.
      while (next.length > MAX_TOASTS) {
        const evicted = next.shift();
        if (evicted) clearTimer(evicted.id);
      }

      toastsRef.current = next;
      setToasts(next);
      timers.current.set(id, setTimeout(() => dismiss(id), duration));
      return id;
    },
    [clearTimer, dismiss],
  );

  useEffect(() => {
    const currentTimers = timers.current;
    return () => {
      for (const timer of currentTimers.values()) clearTimeout(timer);
      currentTimers.clear();
    };
  }, []);

  const success = useCallback(
    (title: string, description?: string) => toast({ title, description, variant: "success" }),
    [toast],
  );
  const error = useCallback(
    (title: string, description?: string) => toast({ title, description, variant: "error" }),
    [toast],
  );
  const info = useCallback(
    (title: string, description?: string) => toast({ title, description, variant: "info" }),
    [toast],
  );

  const value = useMemo<ToastContextValue>(
    () => ({ toast, success, error, info, dismiss }),
    [toast, success, error, info, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-label="Notifications"
        className="pointer-events-none fixed right-3 top-3 z-[100] flex w-[min(calc(100vw-1.5rem),24rem)] flex-col gap-3 sm:right-6 sm:top-6"
      >
        <AnimatePresence initial={false}>
          {toasts.map((item) => {
            const styles = VARIANT_STYLES[item.variant];
            return (
              <motion.div
                key={item.id}
                role={item.variant === "error" ? "alert" : "status"}
                aria-live={item.variant === "error" ? "assertive" : "polite"}
                initial={{ opacity: 0, y: -10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 16, scale: 0.98 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-[var(--shadow-md)] ${styles.container}`}
              >
                <span className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${styles.icon}`}>
                  <ToastIcon variant={item.variant} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-semibold leading-5 ${styles.title}`}>{item.title}</p>
                  {item.description && (
                    <p className={`mt-1 text-sm leading-5 ${styles.description}`}>{item.description}</p>
                  )}
                </div>
                <motion.button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="Dismiss notification"
                  whileTap={{ scale: 0.92 }}
                  transition={PRESS_TRANSITION}
                  className="-mr-1 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-black/5 hover:text-[var(--foreground)]"
                >
                  <Icons.close size={16} />
                </motion.button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider.");
  }
  return context;
}
