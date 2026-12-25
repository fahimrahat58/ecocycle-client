"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import OperatorShell from "@/components/operator/operator-shell";
import { EmptyState, ErrorState, StatusBadge } from "@/components/customer/feedback";
import { CardListSkeleton } from "@/components/ui/skeletons";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { listOperatorAssignments, type OperatorAssignmentListData } from "@/lib/operator-api";
import { isReadyForRecycling } from "@/lib/operator-queue";
import { collectionStatusTone, formatAmount, formatCollectionStatus, formatDate } from "@/lib/request-display";

type StatusFilter = "ALL" | "PAID";

export default function OperatorRecyclingPage() {
  const { call, session, isOperator } = useOperatorApi();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const loadAssignments = useCallback(
    async (): Promise<OperatorAssignmentListData> => listOperatorAssignments(call, {
      page,
      limit,
      status: status === "ALL" ? undefined : status,
      search: search || undefined,
      sort,
    }),
    [call, page, limit, status, search, sort],
  );

  const { state, refetch } = useCustomerResource<OperatorAssignmentListData>(
    `operator-recycling:${session?.user?.id ?? "anonymous"}:${page}:${limit}:${status}:${search}:${sort}`,
    loadAssignments,
    isOperator,
    true,
  );

  const data = state.status === "success" ? state.data ?? null : null;
  const allAssignments = data?.assignments ?? [];
  const assignments = allAssignments.filter(isReadyForRecycling);
  const error = state.status === "error" ? state.error ?? "" : "";

  return (
    <OperatorShell
      title="Waste sorting and recycling"
      description="Record how paid requests were processed, then mark requests completed."
      actions={
        <Link
          href="/operator/requests"
          className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
        >
          Back to assignments
        </Link>
      }
    >
      <div className="eco-card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
        <form
          className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
          onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}
        >
          <div>
            <label htmlFor="recycling-search" className="mb-1 block text-sm font-medium text-gray-700">Search</label>
            <input id="recycling-search" type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
              placeholder="Request number, customer, or address"
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] sm:w-64" />
          </div>
          <div>
            <label htmlFor="recycling-status" className="mb-1 block text-sm font-medium text-gray-700">Collection status</label>
            <select id="recycling-status" value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1); }}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
              <option value="ALL">All paid requests</option>
              <option value="PAID">Paid (payment verified)</option>
            </select>
          </div>
          <div>
            <label htmlFor="recycling-sort" className="mb-1 block text-sm font-medium text-gray-700">Sort</label>
            <select id="recycling-sort" value={sort} onChange={(e) => { setSort(e.target.value as "newest" | "oldest"); setPage(1); }}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
          <button type="submit" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Search</button>
          {(search || status !== "ALL" || sort !== "newest") && (
            <button type="button" onClick={() => { setSearchInput(""); setSearch(""); setStatus("ALL"); setSort("newest"); setPage(1); }}
              className="rounded-lg px-4 py-2.5 text-sm font-semibold text-[var(--muted)] hover:bg-gray-100">Reset</button>
          )}
        </form>
        {data && <p className="text-sm text-[var(--muted)]">Showing ready items from page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} assignments match filter)</p>}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : state.status === "loading" ? (
        <CardListSkeleton count={3} variant="request" label="Loading recycling work" />
      ) : !data || assignments.length === 0 ? (
        <EmptyState
          title="No recycling work pending on this page"
          description="Only requests with verified payment (status PAID) and unprocessed categories appear here. Try another page or filter."
          action={
            <Link
              href="/operator/requests"
              className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
            >
              View assignments
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {assignments.map((request) => {
            const items = request.items ?? [];
            const processed = items.filter((item) => item.processingStatus === "PROCESSED").length;
            return (
              <article key={request.id} className="eco-card p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs text-[var(--muted)]">Request number</p>
                    <p className="font-mono text-sm font-semibold text-gray-800">
                      {request.requestNumber ?? `#${request.id.slice(-8).toUpperCase()}`}
                    </p>
                    <h2 className="mt-3 text-lg font-semibold text-[var(--foreground)]">
                      {request.customer?.name ?? "Customer"}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--muted)]">{request.pickupAddress}</p>
                  </div>
                  <StatusBadge
                    label={formatCollectionStatus(request.collectionStatus)}
                    tone={collectionStatusTone(request.collectionStatus)}
                  />
                </div>

                <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="text-[var(--muted)]">Categories processed</dt>
                    <dd className="mt-1 font-medium text-gray-800">
                      {processed} / {items.length}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">Final fee</dt>
                    <dd className="mt-1 font-medium text-gray-800">{formatAmount(request.finalAmount ?? request.feeCalculation?.totalAmount ?? null)}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">Payment</dt>
                    <dd className="mt-1 font-medium text-gray-800">{request.paymentStatus ?? "UNPAID"}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">Collected</dt>
                    <dd className="mt-1 font-medium text-gray-800">
                      {request.actualWasteRecordedAt ? formatDate(request.actualWasteRecordedAt) : "-"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-wrap gap-2 border-t pt-5">
                  {items.map((item, index) => (
                    <StatusBadge
                      key={item.wasteCategory?.id ?? `${item.wasteCategory?.name ?? "category"}-${index}`}
                      label={`${item.wasteCategory?.name ?? "Unknown category"}: ${item.processingStatus === "PROCESSED" ? "processed" : "pending"}`}
                      tone={item.processingStatus === "PROCESSED" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}
                    />
                  ))}
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/operator/requests/${request.id}`}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    Record recycling
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {data && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
          <PaginationBar
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            total={data.pagination.total}
            limit={limit}
            onPageChange={(p) => setPage(p)}
            onLimitChange={(n) => { setLimit(n); setPage(1); }}
            itemLabel="assignments"
          />
        </div>
      )}
    </OperatorShell>
  );
}
