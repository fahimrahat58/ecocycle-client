"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import {
  listCustomerRecyclingResults,
  type CustomerRecyclingResultListData,
} from "@/lib/customer-api";
import {
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
  formatDate,
} from "@/lib/request-display";

export default function CustomerRecyclingResultsPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const [page, setPage] = useState(1);

  const loadResults = useCallback(async (): Promise<CustomerRecyclingResultListData> =>
    listCustomerRecyclingResults(call, { page, limit: 10 }), [call, page]);

  const { state, refetch } = useCustomerResource<CustomerRecyclingResultListData>(
    `customer-recycling-results:${session?.user?.id ?? "anonymous"}:${page}`,
    loadResults,
    isCustomer,
  );
  const data = state.status === "success" ? state.data ?? null : null;

  return (
    <DashboardShell
      title="Recycling results"
      description="Processing outcomes recorded for items from your own requests."
    >
      {state.status === "error" ? (
        <ErrorState
          message={state.error ?? "Unable to load recycling results."}
          onRetry={() => void refetch()}
        />
      ) : state.status === "loading" || !data ? (
        <LoadingState label="Loading recycling results..." />
      ) : data.results.length === 0 ? (
        <EmptyState
          title="No recycling results yet"
          description="Processed items will appear here after an administrator records recycling outcomes."
          action={
            <Link
              href="/dashboard/requests"
              className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
            >
              View my requests
            </Link>
          }
        />
      ) : (
        <>
          <div className="space-y-5">
            {data.results.map((result, index) => (
              <article
                key={`${result.requestId}-${result.categoryId ?? "category"}-${index}`}
                className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">
                      {result.categoryName || "Unknown category"}
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      Request{" "}
                      <Link
                        href={`/dashboard/requests/${result.requestId}`}
                        className="text-green-700 hover:underline"
                      >
                        #{result.requestId.slice(-6)}
                      </Link>
                      {" · "}Processed{" "}
                      {result.processedAt || result.completedAt
                        ? formatDate(result.processedAt ?? result.completedAt ?? "")
                        : "—"}
                    </p>
                  </div>
                  <StatusBadge
                    label={formatCollectionStatus(result.requestStatus)}
                    tone={collectionStatusTone(result.requestStatus)}
                  />
                </div>

                <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <dt className="text-sm text-gray-500">Requested</dt>
                    <dd className="font-medium text-gray-900">
                      {formatAmount(result.requestedQuantity)} {result.unit}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Collected</dt>
                    <dd className="font-medium text-gray-900">
                      {formatAmount(result.actualCollectedWeight)} {result.unit}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Recyclable</dt>
                    <dd className="font-medium text-green-700">
                      {formatAmount(result.recyclableQuantity)} {result.unit}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-500">Non-recyclable</dt>
                    <dd className="font-medium text-amber-700">
                      {formatAmount(result.nonRecyclableQuantity)} {result.unit}
                    </dd>
                  </div>
                </dl>

                {(result.recyclingCenterName || result.processingNotes) && (
                  <div className="mt-5 rounded-xl bg-gray-50 p-4 text-sm text-gray-700">
                    {result.recyclingCenterName && (
                      <p>
                        <span className="font-semibold">Center:</span>{" "}
                        {result.recyclingCenterName}
                      </p>
                    )}
                    {result.processingNotes && (
                      <p className="mt-1">
                        <span className="font-semibold">Notes:</span>{" "}
                        {result.processingNotes}
                      </p>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>

          {(data.pagination.hasPrevious || data.pagination.hasNext) && (
            <nav
              aria-label="Recycling result pagination"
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
