import type { ReactNode } from "react";

interface StatusBadgeProps {
  label: string;
  tone: string;
}

export function StatusBadge({ label, tone }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ring-black/5 ${tone}`}
      title={label}
    >
      <span className="block min-w-0 truncate">{label}</span>
    </span>
  );
}

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="eco-card p-6">
      <div className="flex items-center gap-4">
        <div className="h-10 w-10 animate-pulse rounded-xl bg-[#e7f3ec]" />
        <div className="flex-1 space-y-3">
          <div className="h-3 w-1/3 animate-pulse rounded bg-gray-200" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-gray-100" />
        </div>
      </div>
      <p className="mt-4 text-sm text-[var(--muted)]">{label}</p>
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="rounded-[var(--radius-lg)] border border-red-200 bg-red-50/80 p-6 text-red-800">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-100 text-sm font-bold">!</span>
        <div>
          <p className="font-semibold">Something couldn&apos;t be loaded</p>
          <p className="mt-1 text-sm leading-6 text-red-700">{message}</p>
          {onRetry && (
            <button type="button" onClick={onRetry} className="mt-4 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100">
              Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="eco-card border-dashed px-6 py-12 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#eaf4ef] text-[var(--primary)]">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path strokeLinecap="round" strokeLinejoin="round" d="M20 13V7a2 2 0 00-2-2h-3M4 7v10a2 2 0 002 2h8m6-6l-8 8m0 0H8m4 0v-4" />
        </svg>
      </div>
      <p className="mt-5 text-lg font-semibold text-[var(--foreground)]">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--muted)]">{description}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={id} className="mt-1.5 text-sm text-red-600">{message}</p>;
}
