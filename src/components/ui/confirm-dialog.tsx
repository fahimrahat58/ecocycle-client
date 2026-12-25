"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { Icons } from "@/components/ui/icons";
import { PRESS_TRANSITION } from "@/components/motion/app-motion";

export type ConfirmTone = "default" | "danger" | "warning" | "success" | "info";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  icon?: ReactNode;
}

interface ConfirmState extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

interface ConfirmContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

const toneStyles: Record<ConfirmTone, { iconWrap: string; iconColor: string; confirmBtn: string; defaultIcon: "info" | "alert" | "checkCircle" | "trash" }> = {
  default: {
    iconWrap: "bg-[var(--primary-soft)]",
    iconColor: "text-[var(--primary)]",
    confirmBtn: "bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] focus-visible:ring-[var(--ring)]",
    defaultIcon: "info",
  },
  info: {
    iconWrap: "bg-[#eaf2fb]",
    iconColor: "text-[#2f6fb0]",
    confirmBtn: "bg-[#2f6fb0] text-white hover:bg-[#26609a] focus-visible:ring-blue-200",
    defaultIcon: "info",
  },
  success: {
    iconWrap: "bg-emerald-50",
    iconColor: "text-emerald-700",
    confirmBtn: "bg-emerald-700 text-white hover:bg-emerald-800 focus-visible:ring-emerald-200",
    defaultIcon: "checkCircle",
  },
  warning: {
    iconWrap: "bg-amber-50",
    iconColor: "text-amber-700",
    confirmBtn: "bg-amber-600 text-white hover:bg-amber-700 focus-visible:ring-amber-200",
    defaultIcon: "alert",
  },
  danger: {
    iconWrap: "bg-red-50",
    iconColor: "text-red-700",
    confirmBtn: "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-200",
    defaultIcon: "trash",
  },
};

function DefaultIcon({ name }: { name: "info" | "alert" | "checkCircle" | "trash" }) {
  if (name === "alert") return <Icons.alert size={22} />;
  if (name === "checkCircle") return <Icons.checkCircle size={22} />;
  if (name === "trash") return <Icons.trash size={22} />;
  return <Icons.info size={22} />;
}

function ConfirmDialog({
  state,
  onClose,
}: {
  state: ConfirmState;
  onClose: (value: boolean) => void;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  const tone = state.tone ?? "default";
  const styles = toneStyles[tone];
  const confirmLabel = state.confirmLabel ?? "Confirm";
  const cancelLabel = state.cancelLabel ?? "Cancel";

  useEffect(() => {
    // Focus the safest action by default (cancel for destructive, confirm otherwise).
    const target = tone === "danger" ? cancelRef.current : confirmRef.current;
    target?.focus();
  }, [tone]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose(false);
        return;
      }
      if (event.key === "Tab") {
        const root = dialogRef.current;
        if (!root) return;
        const focusable = Array.from(
          root.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => !el.hasAttribute("disabled"));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (event.shiftKey) {
          if (active === first || !root.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <motion.div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4"
      role="presentation"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
    >
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-[2px]"
        onClick={() => onClose(false)}
      />
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={state.description ? descriptionId : undefined}
        className="relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border)] bg-white p-6 shadow-[var(--shadow-lg)]"
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
      >
        <div className="flex items-start gap-4">
          <span
            className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${styles.iconWrap} ${styles.iconColor}`}
          >
            {state.icon ?? <DefaultIcon name={styles.defaultIcon} />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold tracking-tight text-[var(--foreground)]">
              {state.title}
            </h2>
            {state.description && (
              <p id={descriptionId} className="mt-2 text-sm leading-6 text-[var(--muted)]">
                {state.description}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <motion.button
            ref={cancelRef}
            type="button"
            onClick={() => onClose(false)}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            transition={PRESS_TRANSITION}
            className="inline-flex items-center justify-center rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--ring)]"
          >
            {cancelLabel}
          </motion.button>
          <motion.button
            ref={confirmRef}
            type="button"
            onClick={() => onClose(true)}
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            transition={PRESS_TRANSITION}
            className={`inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-4 ${styles.confirmBtn}`}
          >
            {confirmLabel}
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ConfirmState | null>(null);
  const stateRef = useRef<ConfirmState | null>(null);

  const close = useCallback((value: boolean) => {
    const current = stateRef.current;
    if (!current) return;
    stateRef.current = null;
    setState(null);
    current.resolve(value);
  }, []);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    // If a dialog is already open, resolve it as cancelled before opening a new one.
    if (stateRef.current) {
      stateRef.current.resolve(false);
    }
    return new Promise<boolean>((resolve) => {
      const next: ConfirmState = { ...options, resolve };
      stateRef.current = next;
      setState(next);
    });
  }, []);

  useEffect(() => {
    return () => {
      // Resolve any pending dialog on unmount to avoid dangling promises.
      if (stateRef.current) {
        stateRef.current.resolve(false);
        stateRef.current = null;
      }
    };
  }, []);

  const value = useMemo<ConfirmContextValue>(() => ({ confirm }), [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <AnimatePresence>{state && <ConfirmDialog state={state} onClose={close} />}</AnimatePresence>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmContextValue["confirm"] {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error("useConfirm must be used within a ConfirmDialogProvider.");
  }
  return context.confirm;
}
