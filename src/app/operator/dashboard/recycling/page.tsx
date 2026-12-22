"use client";

import { useCallback } from "react";
import Link from "next/link";
import OperatorShell from "@/components/operator/operator-shell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { listOperatorAssignments, type OperatorAssignment, type OperatorAssignmentListData } from "@/lib/operator-api";
import { collectionStatusTone, formatAmount, formatCollectionStatus, formatDate } from "@/lib/request-display";

const needsRecycling = (request: OperatorAssignment): boolean => {
  const items = request.items ?? [];
  if (items.length === 0) return false;
  const amountDue = request.finalAmount ?? request.feeCalculation?.totalAmount ?? 0;
  if (amountDue > 0 && request.paymentStatus !== "PAID") return false;
  if (items.some((item) => item.actualCollectedWeight === null)) return false;
  return items.some((item) => item.processingStatus !== "PROCESSED");
};

export default function OperatorRecyclingPage() {
  const { call, session, isOperator } = useOperatorApi();

  const loadAssignments = useCallback(
    async (): Promise<OperatorAssignmentListData> =>
      listOperatorAssignments(call, { page: 1, limit: 100 }),
    [call],
  );

  const { state, refetch } = useCustomerResource<OperatorAssignmentListData>(
    `operator-recycling:${session?.user?.id ?? "anonymous"}`,
    loadAssignments,
    isOperator,
  );

  const data = state.status === "success" ? state.data ?? null : null;
  const assignments = (data?.assignments ?? []).filter(needsRecycling);
  const error = state.status === "error" ? state.error ?? "" : "";

  return (
    <OperatorShell
      title="Waste sorting and recycling"
      description="Record how paid collections were processed, then mark requests completed."
      actions={
        <Link
          href="/operator/requests"
          className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
        >
          Back to assignments
        </Link>
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : state.status === "loading" ? (
        <div className="space-y-4">
          <LoadingState label="Loading recycling work..." />
          <LoadingState label="Loading recycling work..." />
        </div>
      ) : assignments.length === 0 ? (
        <EmptyState
          title="No recycling work pending"
          description="Paid requests with recorded weights and unprocessed categories will appear here."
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
                      #{request.id.slice(-8).toUpperCase()}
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
                    <dd className="mt-1 font-medium text-gray-800">{formatAmount(request.finalAmount)}</dd>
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
    </OperatorShell>
  );
}
