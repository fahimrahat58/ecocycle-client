"use client";

interface Props {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  pageSizeOptions?: number[];
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  itemLabel?: string;
}

export function PaginationBar({
  page,
  totalPages,
  total,
  limit,
  pageSizeOptions = [10, 20, 50],
  onPageChange,
  onLimitChange,
  itemLabel = "records",
}: Props) {
  const safeTotalPages = Math.max(1, totalPages || 1);
  const safePage = Math.min(Math.max(1, page), safeTotalPages);
  const start = total === 0 ? 0 : (safePage - 1) * limit + 1;
  const end = Math.min(safePage * limit, total);

  const pages: number[] = [];
  const windowSize = 5;
  let from = Math.max(1, safePage - Math.floor(windowSize / 2));
  const to = Math.min(safeTotalPages, from + windowSize - 1);
  from = Math.max(1, to - windowSize + 1);
  for (let i = from; i <= to; i += 1) pages.push(i);

  return (
    <div className="flex flex-col gap-3 border-t border-[var(--border)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--muted)]">
        <span>
          Showing <span className="font-medium text-[var(--foreground)]">{start}</span>
          {"\u2013"}
          <span className="font-medium text-[var(--foreground)]">{end}</span> of{" "}
          <span className="font-medium text-[var(--foreground)]">{total}</span> {itemLabel}
        </span>
        <label className="flex items-center gap-2">
          <span className="sr-only">Rows per page</span>
          <select
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-700 outline-none focus:border-[var(--primary)]"
            aria-label="Rows per page"
          >
            {pageSizeOptions.map((n) => (
              <option key={n} value={n}>{n} / page</option>
            ))}
          </select>
        </label>
      </div>
      <nav aria-label="Pagination" className="flex items-center gap-1">
        <button type="button" onClick={() => onPageChange(safePage - 1)} disabled={safePage <= 1}
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-50">
          Previous
        </button>
        <div className="hidden items-center gap-1 sm:flex">
          {from > 1 && (
            <>
              <button type="button" onClick={() => onPageChange(1)} className="min-w-[2rem] rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-700 hover:bg-[var(--surface-muted)]">1</button>
              {from > 2 && <span className="px-1 text-[var(--muted)]">…</span>}
            </>
          )}
          {pages.map((p) => (
            <button key={p} type="button" onClick={() => onPageChange(p)} aria-current={p === safePage ? "page" : undefined}
              className={`min-w-[2rem] rounded-md border px-2 py-1.5 text-sm font-semibold ${p === safePage ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]" : "border-gray-300 bg-white text-gray-700 hover:bg-[var(--surface-muted)]"}`}>
              {p}
            </button>
          ))}
          {to < safeTotalPages && (
            <>
              {to < safeTotalPages - 1 && <span className="px-1 text-[var(--muted)]">…</span>}
              <button type="button" onClick={() => onPageChange(safeTotalPages)} className="min-w-[2rem] rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-700 hover:bg-[var(--surface-muted)]">{safeTotalPages}</button>
            </>
          )}
        </div>
        <span className="px-2 text-sm text-[var(--muted)] sm:hidden">{safePage} / {safeTotalPages}</span>
        <button type="button" onClick={() => onPageChange(safePage + 1)} disabled={safePage >= safeTotalPages}
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-50">
          Next
        </button>
      </nav>
    </div>
  );
}
