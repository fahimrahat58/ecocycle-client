"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import RequestCard from "@/components/customer/request-card";
import { EmptyState, ErrorState, LoadingState } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import {
  COLLECTION_STATUSES,
  listCustomerRequests,
  type CollectionRequestListData,
  type CollectionStatus,
} from "@/lib/customer-api";

type StatusFilter = CollectionStatus | "ALL";

export default function CustomerRequestsPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>("ALL");

  const loadRequests = useCallback(async (): Promise<CollectionRequestListData> =>
    listCustomerRequests(call, {
      page,
      limit: 10,
      status: status === "ALL" ? undefined : status,
    }), [call, page, status]);

  const { state, refetch } = useCustomerResource<CollectionRequestListData>(
    `customer-requests:${session?.user?.id ?? "anonymous"}:${page}:${status}`,
    loadRequests,
    isCustomer,
  );
  const data = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const handleStatusChange = (value: string) => {
    const nextStatus =
      value === "ALL" ||
      COLLECTION_STATUSES.some((option) => option === value)
        ? (value as StatusFilter)
        : "ALL";

    setStatus(nextStatus);
    setPage(1);
  };

  return (
    <DashboardShell
      title="My collection requests"
      description="Review pickup details, collection progress and payment information."
      actions={
        <Link
          href="/dashboard/requests/new"
          className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
        >
          New request
        </Link>
      }
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <label
            htmlFor="status-filter"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Filter by collection status
          </label>

          <select
            id="status-filter"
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
            {data.pagination.total === 1 ? "" : "s"} · Page{" "}
            {data.pagination.page} of {data.pagination.totalPages}
          </p>
        )}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : loading ? (
        <div role="status" className="space-y-5">
          <LoadingState label="Loading collection requests..." />
          <LoadingState label="Loading collection requests..." />
          <LoadingState label="Loading collection requests..." />
        </div>
      ) : !data || data.collectionRequests.length === 0 ? (
        <EmptyState
          title="No collection requests yet"
          description="Create your first request to schedule a waste pickup."
          action={
            <Link
              href="/dashboard/requests/new"
              className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
            >
              Create a request
            </Link>
          }
        />
      ) : (
        <>
          <div className="space-y-5">
            {data.collectionRequests.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                onCancelled={() => void refetch()}
              />
            ))}
          </div>

          {(data.pagination.hasPrevious || data.pagination.hasNext) && (
            <nav
              aria-label="Collection request pagination"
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
    </DashboardShell>
  );
}
