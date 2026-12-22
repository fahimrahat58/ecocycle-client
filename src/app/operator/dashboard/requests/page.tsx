"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import OperatorShell from "@/components/operator/operator-shell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { listOperatorAssignments, type OperatorAssignment, type OperatorAssignmentListData } from "@/lib/operator-api";
import { COLLECTION_STATUSES, type CollectionStatus } from "@/lib/customer-api";
import { collectionStatusTone, formatAmount, formatCollectionStatus, formatDate } from "@/lib/request-display";

type StatusFilter = CollectionStatus | "ALL";

const categorySummary = (request: OperatorAssignment): string => {
  const items = request.items ?? [];
  if (items.length === 0) return request.wasteCategory?.name ?? "—";
  return items.map((item) => item.wasteCategory?.name ?? "Unknown category").join(", ");
};

const estimatedWeightSummary = (request: OperatorAssignment): string => {
  const items = request.items ?? [];
  if (items.length === 0) return `${formatAmount(request.quantity)} ${request.unit}`;
  const units = new Set(items.map((item) => item.unit));
  if (units.size === 1) {
    const total = items.reduce((sum, item) => sum + item.quantity, 0);
    return `${formatAmount(total)} ${items[0].unit}`;
  }
  return items.map((item) => `${formatAmount(item.quantity)} ${item.unit}`).join(", ");
};

export default function OperatorRequestsPage() {
  const { call, session, isOperator } = useOperatorApi();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");

  const loadRequests = useCallback(
    async (): Promise<OperatorAssignmentListData> =>
      listOperatorAssignments(call, {
        page,
        limit: 10,
        status: status === "ALL" ? undefined : status,
        search: search || undefined,
        sort,
      }),
    [call, page, search, sort, status],
  );

  const { state, refetch } = useCustomerResource<OperatorAssignmentListData>(
    `operator-requests:${session?.user?.id ?? "anonymous"}:${page}:${status}:${search}:${sort}`,
    loadRequests,
    isOperator,
  );
  const data = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const applySearch = () => {
    setSearch(searchInput.trim());
    setPage(1);
  };

  const clearFilters = () => {
    setStatus("ALL");
    setSearchInput("");
    setSearch("");
    setSort("newest");
    setPage(1);
  };

  const handleStatusChange = (value: string) => {
    const nextStatus =
      value === "ALL" || COLLECTION_STATUSES.some((option) => option === value)
        ? (value as StatusFilter)
        : "ALL";

    setStatus(nextStatus);
    setPage(1);
  };

  return (
    <OperatorShell
      title="Assigned collection requests"
      description="Review your assignments and open a request to update its collection progress."
      actions={
        <Link
          href="/operator/dashboard"
          className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
        >
          Back to overview
        </Link>
      }
    >
      <div className="eco-card mb-6 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <form
          className="sm:col-span-2 lg:col-span-2"
          onSubmit={(event) => {
            event.preventDefault();
            applySearch();
          }}
        >
          <label
            htmlFor="operator-assignment-search"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Search assignments
          </label>
          <div className="flex gap-2">
            <input
              id="operator-assignment-search"
              type="search"
              maxLength={100}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Request ID, customer, address, category"
              className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
            />
            <button
              type="submit"
              className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
            >
              Search
            </button>
          </div>
        </form>

        <div>
          <label
            htmlFor="operator-status-filter"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Filter by status
          </label>
          <select
            id="operator-status-filter"
            value={status}
            onChange={(event) => handleStatusChange(event.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
          >
            <option value="ALL">All statuses</option>
            {COLLECTION_STATUSES.map((option) => (
              <option key={option} value={option}>
                {formatCollectionStatus(option)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="operator-sort"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Sort by request date
          </label>
          <select
            id="operator-sort"
            value={sort}
            onChange={(event) => {
              setSort(event.target.value === "oldest" ? "oldest" : "newest");
              setPage(1);
            }}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
      </div>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {data && !loading && !error && (
          <p className="text-sm text-[var(--muted)]">
            {data.pagination.total} request
            {data.pagination.total === 1 ? "" : "s"} · Page {data.pagination.page} of{" "}
            {data.pagination.totalPages}
          </p>
        )}
        {(status !== "ALL" || search || sort !== "newest") && (
          <button
            type="button"
            onClick={clearFilters}
            className="self-start rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
          >
            Clear filters
          </button>
        )}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : loading ? (
        <div role="status" className="space-y-5">
          <LoadingState label="Loading assigned requests..." />
          <LoadingState label="Loading assigned requests..." />
          <LoadingState label="Loading assigned requests..." />
        </div>
      ) : !data || data.assignments.length === 0 ? (
        <EmptyState
          title="No assignments found"
          description="There are no collection requests matching this filter."
          action={
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
            >
              Clear filters
            </button>
          }
        />
      ) : (
        <>
          <div className="space-y-5">
            {data.assignments.map((request) => (
              <article
                key={request.id}
                className="eco-card p-6"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs text-[var(--muted)]">Request number</p>
                    <p className="font-mono text-sm font-semibold text-gray-800">
                      #{request.id.slice(-8).toUpperCase()}
                    </p>
                  </div>

                  <StatusBadge
                    label={formatCollectionStatus(request.collectionStatus)}
                    tone={collectionStatusTone(request.collectionStatus)}
                  />
                </div>

                <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <dt className="text-[var(--muted)]">Customer</dt>
                    <dd className="mt-1 font-medium text-gray-800">
                      {request.customer?.name ?? "Customer unavailable"}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[var(--muted)]">Pickup address</dt>
                    <dd className="mt-1 font-medium text-gray-800">{request.pickupAddress}</dd>
                  </div>

                  <div>
                    <dt className="text-[var(--muted)]">Preferred pickup date</dt>
                    <dd className="mt-1 font-medium text-gray-800">
                      {formatDate(request.preferredPickupDate)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[var(--muted)]">Waste categories</dt>
                    <dd className="mt-1 font-medium text-gray-800">{categorySummary(request)}</dd>
                  </div>

                  <div>
                    <dt className="text-[var(--muted)]">Estimated weight</dt>
                    <dd className="mt-1 font-medium text-gray-800">
                      {estimatedWeightSummary(request)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[var(--muted)]">Requested on</dt>
                    <dd className="mt-1 font-medium text-gray-800">
                      {formatDate(request.createdAt)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-wrap items-center gap-3 border-t pt-5">
                  <Link
                    href={`/operator/requests/${request.id}`}
                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
                  >
                    View details
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {(data.pagination.hasPrevious || data.pagination.hasNext) && (
            <nav
              aria-label="Assigned request pagination"
              className="mt-6 flex items-center justify-center gap-4"
            >
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={!data.pagination.hasPrevious}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>

              <span className="text-sm text-[var(--muted)]">
                {data.pagination.page} / {data.pagination.totalPages}
              </span>

              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={!data.pagination.hasNext}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </OperatorShell>
  );
}
