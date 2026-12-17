"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import OperatorShell from "@/components/operator/operator-shell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { listOperatorAssignments, type OperatorAssignmentListData } from "@/lib/operator-api";
import { COLLECTION_STATUSES, type CollectionStatus } from "@/lib/customer-api";
import { collectionStatusTone, formatCollectionStatus, formatDate } from "@/lib/request-display";

type StatusFilter = CollectionStatus | "ALL";

export default function OperatorRequestsPage() {
  const { call, session, isOperator } = useOperatorApi();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>("ALL");

  const loadRequests = useCallback(
    async (): Promise<OperatorAssignmentListData> =>
      listOperatorAssignments(call, {
        page,
        limit: 10,
        status: status === "ALL" ? undefined : status,
      }),
    [call, page, status],
  );

  const { state, refetch } = useCustomerResource<OperatorAssignmentListData>(
    `operator-requests:${session?.user?.id ?? "anonymous"}:${page}:${status}`,
    loadRequests,
    isOperator,
  );
  const data = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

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
          className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
        >
          Back to overview
        </Link>
      }
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <label
            htmlFor="operator-status-filter"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Filter by collection status
          </label>

          <select
            id="operator-status-filter"
            value={status}
            onChange={(event) => handleStatusChange(event.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
          >
            <option value="ALL">All statuses</option>
            {COLLECTION_STATUSES.map((option) => (
              <option key={option} value={option}>
                {option.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>

        {data && !loading && !error && (
          <p className="text-sm text-gray-500">
            {data.pagination.total} request
            {data.pagination.total === 1 ? "" : "s"} · Page {data.pagination.page} of{" "}
            {data.pagination.totalPages}
          </p>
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
              onClick={() => {
                setStatus("ALL");
                setPage(1);
              }}
              className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Clear filter
            </button>
          }
        />
      ) : (
        <>
          <div className="space-y-5">
            {data.assignments.map((request) => (
              <article
                key={request.id}
                className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs text-gray-500">Request ID</p>
                    <p className="break-all font-mono text-sm font-semibold text-gray-800">
                      {request.id}
                    </p>
                  </div>

                  <StatusBadge
                    label={formatCollectionStatus(request.collectionStatus)}
                    tone={collectionStatusTone(request.collectionStatus)}
                  />
                </div>

                <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <dt className="text-gray-500">Customer</dt>
                    <dd className="mt-1 font-medium text-gray-800">
                      {request.customer?.name ?? "Customer unavailable"}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-gray-500">Waste category</dt>
                    <dd className="mt-1 font-medium text-gray-800">
                      {request.wasteCategory?.name ?? "Category unavailable"}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-gray-500">Collection address</dt>
                    <dd className="mt-1 font-medium text-gray-800">{request.pickupAddress}</dd>
                  </div>

                  <div>
                    <dt className="text-gray-500">Created</dt>
                    <dd className="mt-1 font-medium text-gray-800">
                      {formatDate(request.createdAt)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-gray-500">Quantity</dt>
                    <dd className="mt-1 font-medium text-gray-800">
                      {request.quantity} {request.unit}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex flex-wrap items-center gap-3 border-t pt-5">
                  <Link
                    href={`/operator/dashboard/requests/${request.id}`}
                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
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

              <span className="text-sm text-gray-600">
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
