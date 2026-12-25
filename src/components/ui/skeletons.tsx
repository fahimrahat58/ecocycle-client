import type { CSSProperties, ReactNode } from "react";

export function Skeleton({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden="true" style={style} className={`eco-skeleton rounded-lg ${className}`.trim()} />;
}

export function SkeletonStatus({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function SkeletonText({ lines = 3, className = "" }: { lines?: number; className?: string }) {
  const widths = ["w-full", "w-11/12", "w-4/5", "w-2/3"];
  return (
    <div className={`space-y-2.5 ${className}`.trim()}>
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton key={index} className={`h-3 ${widths[index % widths.length]}`} />
      ))}
    </div>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="eco-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-4 h-8 w-16" />
          <Skeleton className="mt-3 h-3 w-20" />
        </div>
        <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
      </div>
    </div>
  );
}

export function StatGridSkeleton({
  count = 4,
  columns = "sm:grid-cols-2 xl:grid-cols-4",
  label = "Loading summary metrics",
}: {
  count?: number;
  columns?: string;
  label?: string;
}) {
  return (
    <SkeletonStatus label={label} className={`grid gap-4 ${columns}`.trim()}>
      {Array.from({ length: count }).map((_, index) => (
        <StatCardSkeleton key={index} />
      ))}
    </SkeletonStatus>
  );
}

export function ChartCardSkeleton({ height = "h-64", label = "Loading chart" }: { height?: string; label?: string }) {
  return (
    <div className="eco-card p-6">
      <Skeleton className="h-5 w-44" />
      <Skeleton className="mt-2 h-3 w-64 max-w-full" />
      <SkeletonStatus label={label} className={`mt-6 flex items-center justify-center ${height}`}>
        <div className="flex h-full w-full items-end gap-3 px-2 pb-6">
          {[55, 80, 42, 90, 65, 75, 50].map((value, index) => (
            <Skeleton key={index} className="flex-1 rounded-t-md" style={{ height: `${value}%` }} />
          ))}
        </div>
      </SkeletonStatus>
    </div>
  );
}

export function DashboardSkeleton({
  stats = 4,
  statColumns = "sm:grid-cols-2 xl:grid-cols-4",
  charts = 2,
  label = "Loading dashboard",
}: {
  stats?: number;
  statColumns?: string;
  charts?: number;
  label?: string;
}) {
  return (
    <SkeletonStatus label={label} className="space-y-6">
      <StatGridSkeleton count={stats} columns={statColumns} label={label} />
      {charts > 0 && (
        <div className="grid gap-6 xl:grid-cols-2">
          {Array.from({ length: charts }).map((_, index) => (
            <ChartCardSkeleton key={index} />
          ))}
        </div>
      )}
    </SkeletonStatus>
  );
}

export function TableSkeleton({
  rows = 6,
  columns = 6,
  label = "Loading table",
}: {
  rows?: number;
  columns?: number;
  label?: string;
}) {
  return (
    <SkeletonStatus label={label} className="overflow-hidden rounded-xl border border-[var(--border)] bg-white">
      <div className="flex items-center gap-4 bg-[var(--surface-muted)] px-4 py-3.5">
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton key={index} className={`h-3 ${index === 0 ? "w-28" : "flex-1"}`} />
        ))}
      </div>
      <div className="divide-y divide-[var(--border)]">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div key={rowIndex} className="flex items-center gap-4 px-4 py-4">
            {Array.from({ length: columns }).map((_, colIndex) => (
              <div key={colIndex} className={colIndex === 0 ? "w-28 shrink-0 space-y-2" : "flex-1 space-y-2"}>
                <Skeleton className="h-3.5 w-full" />
                {colIndex === 0 && <Skeleton className="h-3 w-2/3" />}
              </div>
            ))}
          </div>
        ))}
      </div>
    </SkeletonStatus>
  );
}

export function CardListSkeleton({
  count = 3,
  label = "Loading items",
  variant = "request",
}: {
  count?: number;
  label?: string;
  variant?: "request" | "notification" | "document";
}) {
  return (
    <SkeletonStatus label={label} className="space-y-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="eco-card p-5 sm:p-6">
          {variant === "notification" ? (
            <div className="flex items-start gap-3">
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
              <div className="flex-1">
                <Skeleton className="h-4 w-40 max-w-full" />
                <Skeleton className="mt-2 h-3 w-full" />
                <Skeleton className="mt-2 h-3 w-3/4" />
                <Skeleton className="mt-3 h-3 w-24" />
              </div>
              <Skeleton className="h-8 w-20 shrink-0 rounded-lg" />
            </div>
          ) : variant === "document" ? (
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <Skeleton className="h-4 w-48 max-w-full" />
                <Skeleton className="mt-2 h-3 w-56 max-w-full" />
                <Skeleton className="mt-2 h-3 w-36" />
              </div>
              <Skeleton className="h-8 w-16 shrink-0 rounded-lg" />
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="mt-2 h-4 w-36" />
                  <Skeleton className="mt-3 h-5 w-48 max-w-full" />
                </div>
                <Skeleton className="h-6 w-24 shrink-0 rounded-full" />
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((__, fieldIndex) => (
                  <div key={fieldIndex}>
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="mt-2 h-4 w-32 max-w-full" />
                  </div>
                ))}
              </div>
              <div className="mt-5 flex gap-3 border-t border-[var(--border)] pt-5">
                <Skeleton className="h-9 w-28 rounded-lg" />
              </div>
            </>
          )}
        </div>
      ))}
    </SkeletonStatus>
  );
}

export function CategoryCardSkeleton() {
  return (
    <div className="eco-card flex flex-col overflow-hidden">
      <div className="relative h-48 overflow-hidden">
        <Skeleton className="h-full w-full rounded-none" />
        <Skeleton className="absolute left-4 top-4 h-6 w-24 rounded-full" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <Skeleton className="h-5 w-2/3" />
        <div className="mt-3 space-y-2">
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-11/12" />
          <Skeleton className="h-3 w-3/4" />
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          <Skeleton className="h-6 w-16 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-14 rounded-full" />
        </div>
        <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-20" />
        </div>
      </div>
    </div>
  );
}

export function CategoryGridSkeleton({
  count = 6,
  columns = "sm:grid-cols-2 lg:grid-cols-3",
  label = "Loading waste categories",
}: {
  count?: number;
  columns?: string;
  label?: string;
}) {
  return (
    <SkeletonStatus label={label} className={`grid gap-6 ${columns}`.trim()}>
      {Array.from({ length: count }).map((_, index) => (
        <CategoryCardSkeleton key={index} />
      ))}
    </SkeletonStatus>
  );
}

export function CategoryDetailSkeleton({ label = "Loading category details" }: { label?: string }) {
  return (
    <SkeletonStatus label={label} className="eco-container py-10 sm:py-14">
      <Skeleton className="h-4 w-64 max-w-full" />
      <div className="mt-8 grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
        <Skeleton className="h-[280px] w-full rounded-[1.5rem] sm:h-[380px] lg:h-[460px]" />
        <div>
          <Skeleton className="h-6 w-28 rounded-full" />
          <Skeleton className="mt-5 h-10 w-3/4" />
          <div className="mt-5 space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
          </div>
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
          <Skeleton className="mt-6 h-32 rounded-2xl" />
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Skeleton className="h-12 w-full rounded-xl sm:w-56" />
            <Skeleton className="h-12 w-full rounded-xl sm:w-36" />
          </div>
        </div>
      </div>
    </SkeletonStatus>
  );
}

export function RequestDetailSkeleton({ label = "Loading request details" }: { label?: string }) {
  return (
    <SkeletonStatus label={label} className="space-y-6">
      <div className="eco-card p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex-1">
            <div className="flex gap-2">
              <Skeleton className="h-6 w-24 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="mt-4 h-8 w-64 max-w-full" />
            <Skeleton className="mt-3 h-4 w-72 max-w-full" />
            <Skeleton className="mt-2 h-4 w-40" />
          </div>
          <div className="flex flex-col gap-3 lg:items-end">
            <Skeleton className="h-20 w-40 rounded-xl" />
            <Skeleton className="h-10 w-32 rounded-lg" />
          </div>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div key={index} className="eco-card p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="mt-2 h-3 w-56 max-w-full" />
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((__, fieldIndex) => (
                <div key={fieldIndex}>
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="mt-2 h-4 w-32 max-w-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="eco-card p-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="mt-2 h-3 w-64 max-w-full" />
        <div className="mt-5">
          <TableSkeleton rows={3} columns={5} label={label} />
        </div>
      </div>
    </SkeletonStatus>
  );
}

export function FormPanelSkeleton({ label = "Loading form", fields = 4 }: { label?: string; fields?: number }) {
  return (
    <SkeletonStatus label={label} className="eco-card p-6">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="mt-2 h-3 w-64 max-w-full" />
      <div className="mt-6 space-y-5">
        {Array.from({ length: fields }).map((_, index) => (
          <div key={index}>
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="mt-2 h-11 w-full rounded-xl" />
          </div>
        ))}
        <Skeleton className="h-10 w-32 rounded-lg" />
      </div>
    </SkeletonStatus>
  );
}

export function ProfileSkeleton({ label = "Loading profile" }: { label?: string }) {
  return (
    <SkeletonStatus label={label} className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="eco-card p-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-16 w-16 shrink-0 rounded-2xl" />
          <div className="flex-1">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="mt-2 h-3.5 w-48 max-w-full" />
            <Skeleton className="mt-2 h-5 w-20 rounded-full" />
          </div>
        </div>
        <Skeleton className="mt-6 h-20 w-full rounded-xl" />
      </div>
      <FormPanelSkeleton label={label} fields={4} />
    </SkeletonStatus>
  );
}

export function AuthPageSkeleton({ label = "Loading sign-in form" }: { label?: string }) {
  return (
    <main className="min-h-screen bg-[var(--background)]">
      <SkeletonStatus label={label} className="eco-container grid min-h-screen items-center gap-10 py-10 lg:grid-cols-2 lg:py-16">
        <div className="hidden lg:block">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-11 w-11 rounded-xl" />
            <Skeleton className="h-7 w-32" />
          </div>
          <Skeleton className="mt-10 h-4 w-28" />
          <Skeleton className="mt-4 h-12 w-full max-w-lg" />
          <Skeleton className="mt-3 h-12 w-4/5 max-w-md" />
          <div className="mt-6 space-y-3">
            <Skeleton className="h-4 w-full max-w-lg" />
            <Skeleton className="h-4 w-11/12 max-w-md" />
          </div>
          <div className="mt-10 space-y-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3">
                <Skeleton className="h-8 w-8 rounded-full" />
                <Skeleton className="h-4 w-56" />
              </div>
            ))}
          </div>
          <Skeleton className="mt-12 h-72 w-full rounded-[1.5rem]" />
        </div>
        <div className="mx-auto w-full max-w-md">
          <div className="eco-card p-7 sm:p-8">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="mt-4 h-8 w-48" />
            <Skeleton className="mt-3 h-4 w-full" />
            <div className="mt-7 space-y-5">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index}>
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="mt-2 h-12 w-full rounded-xl" />
                </div>
              ))}
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
            <Skeleton className="mt-7 h-4 w-3/5" />
          </div>
        </div>
      </SkeletonStatus>
    </main>
  );
}

export function DashboardFrameSkeleton({ label = "Loading dashboard" }: { label?: string }) {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SkeletonStatus label={label} className="flex min-h-screen">
        <aside className="hidden w-[280px] shrink-0 border-r border-[var(--border)] bg-white p-5 lg:block">
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-9 w-9 rounded-xl" />
            <div>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-1.5 h-2.5 w-20" />
            </div>
          </div>
          <div className="mt-8 space-y-2">
            {Array.from({ length: 7 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3 px-2 py-2.5">
                <Skeleton className="h-8 w-8 rounded-lg" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        </aside>
        <div className="min-w-0 flex-1">
          <div className="flex min-h-[72px] items-center justify-between gap-4 border-b border-[var(--border)] bg-white px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-lg lg:hidden" />
              <div className="hidden sm:block">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="mt-2 h-4 w-36" />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <Skeleton className="h-10 w-28 rounded-lg" />
            </div>
          </div>
          <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            <div className="mx-auto max-w-7xl">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="mt-3 h-8 w-64 max-w-full" />
              <Skeleton className="mt-3 h-4 w-96 max-w-full" />
              <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <StatCardSkeleton key={index} />
                ))}
              </div>
              <div className="mt-6 grid gap-6 xl:grid-cols-2">
                <ChartCardSkeleton label={label} />
                <ChartCardSkeleton label={label} />
              </div>
            </div>
          </div>
        </div>
      </SkeletonStatus>
    </div>
  );
}

export function InlineDetailSkeleton({ label = "Loading details", lines = 8 }: { label?: string; lines?: number }) {
  return (
    <SkeletonStatus label={label} className="mt-4 space-y-3">
      {Array.from({ length: lines }).map((_, index) => (
        <div key={index} className="flex items-center gap-2">
          <Skeleton className="h-3 w-24 shrink-0" />
          <Skeleton className={`h-3 ${index % 2 === 0 ? "w-2/3" : "w-1/2"}`} />
        </div>
      ))}
      <div className="mt-4 rounded-xl border border-[var(--border)] p-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-3 h-3 w-full" />
        <Skeleton className="mt-2 h-3 w-4/5" />
        <Skeleton className="mt-2 h-3 w-2/3" />
      </div>
    </SkeletonStatus>
  );
}

export function AdminCategoryListSkeleton({ count = 3, label = "Loading categories" }: { count?: number; label?: string }) {
  return (
    <SkeletonStatus label={label} className="space-y-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="eco-card p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="mt-2 h-3.5 w-44" />
              <Skeleton className="mt-3 h-3.5 w-full max-w-xl" />
              <Skeleton className="mt-2 h-3.5 w-4/5 max-w-lg" />
              <Skeleton className="mt-3 h-3 w-36" />
              <Skeleton className="mt-2 h-3 w-56" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-9 w-24 rounded-lg" />
              <Skeleton className="h-9 w-24 rounded-lg" />
              <Skeleton className="h-9 w-16 rounded-lg" />
            </div>
          </div>
          <div className="mt-4 border-t border-[var(--border)] pt-4">
            <Skeleton className="h-3 w-24" />
            <div className="mt-2 flex flex-wrap gap-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </SkeletonStatus>
  );
}

export function CategoryEditorSkeleton({ label = "Loading category" }: { label?: string }) {
  return (
    <SkeletonStatus label={label} className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
      <FormPanelSkeleton label={label} fields={6} />
      <div className="space-y-6">
        <div className="eco-card p-6">
          <Skeleton className="h-5 w-36" />
          <div className="mt-5 space-y-4">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
          </div>
        </div>
        <div className="eco-card p-6">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="mt-2 h-3 w-64 max-w-full" />
          <Skeleton className="mt-4 h-56 w-full rounded-lg" />
        </div>
      </div>
    </SkeletonStatus>
  );
}

export function RequestFormSkeleton({ label = "Loading request form" }: { label?: string }) {
  return (
    <SkeletonStatus label={label} className="max-w-3xl space-y-6">
      <div className="eco-card p-6">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-5 w-24 rounded-full" />
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex gap-3 rounded-xl border border-[var(--border)] p-3">
              <Skeleton className="h-14 w-14 shrink-0 rounded-lg" />
              <div className="flex-1">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="mt-2 h-3 w-1/2" />
                <Skeleton className="mt-2 h-3 w-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="eco-card space-y-5 p-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-2 h-11 w-full rounded-xl" />
          </div>
          <div>
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-2 h-11 w-full rounded-xl" />
          </div>
        </div>
        <div>
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-2 h-28 w-full rounded-xl" />
        </div>
        <div>
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-2 h-11 w-full rounded-xl" />
        </div>
        <div className="flex gap-3">
          <Skeleton className="h-11 w-48 rounded-lg" />
          <Skeleton className="h-11 w-24 rounded-lg" />
        </div>
      </div>
    </SkeletonStatus>
  );
}

export function PageSkeleton({ label = "Loading page" }: { label?: string }) {
  return (
    <div className="min-h-screen bg-[var(--background)]">
      <SkeletonStatus label={label} className="eco-container py-10 sm:py-14">
        <Skeleton className="h-4 w-56 max-w-full" />
        <Skeleton className="mt-8 h-6 w-28 rounded-full" />
        <Skeleton className="mt-4 h-10 w-3/4 max-w-2xl" />
        <Skeleton className="mt-4 h-4 w-full max-w-xl" />
        <Skeleton className="mt-2.5 h-4 w-11/12 max-w-lg" />
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="eco-card p-6">
              <Skeleton className="h-11 w-11 rounded-xl" />
              <Skeleton className="mt-5 h-5 w-2/3" />
              <Skeleton className="mt-3 h-3.5 w-full" />
              <Skeleton className="mt-2 h-3.5 w-11/12" />
              <Skeleton className="mt-2 h-3.5 w-3/4" />
              <Skeleton className="mt-5 h-4 w-24" />
            </div>
          ))}
        </div>
      </SkeletonStatus>
    </div>
  );
}

export function VerificationSkeleton({ label = "Verifying payment status" }: { label?: string }) {
  return (
    <SkeletonStatus label={label} className="space-y-6">
      <div className="rounded-2xl border border-[var(--border)] bg-white p-6">
        <Skeleton className="h-6 w-72 max-w-full" />
        <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      </div>
      <div className="eco-card p-6">
        <div className="flex gap-2">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-2 h-5 w-28" />
          </div>
          <div>
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-2 h-5 w-32" />
          </div>
        </div>
        <div className="mt-6 flex gap-3">
          <Skeleton className="h-10 w-44 rounded-lg" />
          <Skeleton className="h-10 w-28 rounded-lg" />
        </div>
      </div>
    </SkeletonStatus>
  );
}
