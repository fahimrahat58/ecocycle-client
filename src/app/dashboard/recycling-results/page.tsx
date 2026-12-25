"use client";

import { useCallback, useState } from "react";
import { PaginationBar } from "@/components/ui/pagination-bar";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, StatusBadge } from "@/components/customer/feedback";
import { CardListSkeleton } from "@/components/ui/skeletons";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { listCustomerRecyclingResults, type CustomerRecyclingResultListData } from "@/lib/customer-api";
import { collectionStatusTone, formatAmount, formatCollectionStatus, formatDate } from "@/lib/request-display";

export default function CustomerRecyclingResultsPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sort, setSort] = useState<"newest" | "oldest">("newest");

  const loadResults = useCallback(async (): Promise<CustomerRecyclingResultListData> =>
    listCustomerRecyclingResults(call, { page, limit, sort }), [call, page, limit, sort]);

  const { state, refetch } = useCustomerResource<CustomerRecyclingResultListData>(
    `customer-recycling-results:${session?.user?.id ?? "anonymous"}:${page}:${limit}:${sort}`, loadResults, isCustomer,
  );
  const data = state.status === "success" ? state.data : null;

  return (
    <DashboardShell title="Recycling results" description="Processing outcomes recorded for items from your own requests.">
      {state.status === "loading" && <CardListSkeleton count={3} variant="request" label="Loading recycling results" />}
      {state.status === "error" && <ErrorState message={state.error ?? "Unable to load recycling results."} onRetry={() => void refetch()} />}
      {state.status === "success" && (!data || data.results.length === 0) && (
        <EmptyState title="No recycling results yet" description="Processed items will appear here after an administrator records recycling outcomes." action={<Link href="/dashboard/requests" className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">View my requests</Link>} />
      )}

      {state.status === "success" && data && data.results.length > 0 && (
        <>
          <div className="eco-card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <label htmlFor="recycling-sort" className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Sort by processing date</label>
              <select id="recycling-sort" value={sort} onChange={(e) => { setSort(e.target.value as "newest" | "oldest"); setPage(1); }}
                className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] sm:w-64">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>
          </div>
          <div className="space-y-5">
            {data.results.map((result, index) => (
              <article key={`${result.requestId}-${result.categoryId ?? "category"}-${index}`} className="eco-card p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-[var(--foreground)]">{result.categoryName || "Unknown category"}</h2>
                      <StatusBadge label={formatCollectionStatus(result.requestStatus)} tone={collectionStatusTone(result.requestStatus)} />
                    </div>
                    <p className="mt-2 text-sm text-[var(--muted)]">
                      Request <Link href={`/dashboard/requests/${result.requestId}`} className="font-medium text-[var(--primary)] hover:underline">#{result.requestId.slice(-8).toUpperCase()}</Link>
                      {" · "}Processed {result.processedAt || result.completedAt ? formatDate(result.processedAt ?? result.completedAt ?? "") : "—"}
                    </p>
                  </div>
                  <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${result.processingStatus === "PROCESSED" ? "bg-[#e7f3ec] text-[#1f7a55]" : "bg-gray-100 text-gray-600"}`}>
                    {result.processingStatus === "PROCESSED" ? "Processed" : "Not processed"}
                  </span>
                </div>

                <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl bg-[var(--surface-muted)] p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Requested</dt><dd className="mt-1 text-sm font-semibold text-[var(--foreground)]">{formatAmount(result.requestedQuantity)} {result.unit}</dd></div>
                  <div className="rounded-xl bg-[var(--surface-muted)] p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Collected</dt><dd className="mt-1 text-sm font-semibold text-[var(--foreground)]">{formatAmount(result.actualCollectedWeight)} {result.unit}</dd></div>
                  <div className="rounded-xl bg-[#f2f9f5] p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-[#1f7a55]">Recyclable</dt><dd className="mt-1 text-sm font-semibold text-[#1f7a55]">{formatAmount(result.recyclableQuantity)} {result.unit}</dd></div>
                  <div className="rounded-xl bg-amber-50/70 p-4"><dt className="text-xs font-semibold uppercase tracking-wide text-amber-700">Non-recyclable</dt><dd className="mt-1 text-sm font-semibold text-amber-800">{formatAmount(result.nonRecyclableQuantity)} {result.unit}</dd></div>
                </dl>

                {(result.recyclingCenterName || result.processingNotes) && (
                  <div className="mt-5 rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-sm text-gray-700">
                    {result.recyclingCenterName && <p><span className="font-semibold text-[var(--foreground)]">Center:</span> {result.recyclingCenterName}</p>}
                    {result.processingNotes && <p className={result.recyclingCenterName ? "mt-1" : ""}><span className="font-semibold text-[var(--foreground)]">Notes:</span> {result.processingNotes}</p>}
                  </div>
                )}
              </article>
            ))}
          </div>

          {<PaginationBar page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} limit={limit} onPageChange={(p)=>setPage(p)} onLimitChange={(n)=>{setLimit(n); setPage(1);}} itemLabel="requests" />}
        </>
      )}
    </DashboardShell>
  );
}