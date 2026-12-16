import type { ReactNode } from "react";

interface StatusBadgeProps {
  label: string;
  tone: string;
}

export function StatusBadge({ label, tone }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${tone}`}
    >
      {label}
    </span>
  );
}

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div
      role="status"
      className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
    >
      <div className="h-4 w-1/3 animate-pulse rounded bg-gray-200" />
      <div className="mt-4 h-8 w-2/3 animate-pulse rounded bg-gray-100" />
      <p className="mt-4 text-sm text-gray-500">{label}</p>
    </div>
  );
}

interface ErrorStateProps {
  message: string;
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700"
    >
      <p className="font-semibold">Unable to load this information</p>
      <p className="mt-2 text-sm">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-red-700 border border-red-200 hover:bg-red-100"
        >
          Try again
        </button>
      )}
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
    <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
      <p className="text-lg font-semibold text-gray-900">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function FieldError({
  id,
  message,
}: {
  id: string;
  message?: string;
}) {
  if (!message) {
    return null;
  }

  return (
    <p id={id} className="mt-1 text-sm text-red-600">
      {message}
    </p>
  );
}
