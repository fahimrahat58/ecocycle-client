"use client";

import { useCallback } from "react";
import Link from "next/link";
import CancelRequestButton from "@/components/customer/cancel-request-button";
import DashboardShell from "@/components/customer/dashboard-shell";
import PayNowButton from "@/components/customer/pay-now-button";
import { ErrorState, StatusBadge } from "@/components/customer/feedback";
import { SafeImage } from "@/components/ui/safe-image";
import { RequestDetailSkeleton } from "@/components/ui/skeletons";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import {
  getCustomerRequest,
  type CollectionRequest,
  type CollectionStatus,
} from "@/lib/customer-api";
import {
  canCancelRequest,
  canPayRequest,
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
  formatDate,
  formatPaymentStatus,
  formatRequestItemLine,
  formatRequestNumber,
  nextRequiredStep,
  paymentStatusTone,
} from "@/lib/request-display";
import { SectionCard, MiniEmpty } from "@/components/ui/primitives";
import { Icons } from "@/components/ui/icons";

interface RequestDetailsProps {
  requestId: string;
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{label}</p>
      <p className="mt-1.5 text-sm text-[var(--foreground)]">{value || "-"}</p>
    </div>
  );
}

type TimelineState = "done" | "current" | "upcoming" | "failed";

interface TimelineStep {
  key: string;
  title: string;
  description?: string;
  timestamp?: string | null;
  state: TimelineState;
}

const REVIEW_PENDING: CollectionStatus[] = ["PENDING", "REQUESTED"];
const AFTER_REVIEW: CollectionStatus[] = [
  "APPROVED",
  "ASSIGNED",
  "SCHEDULED",
  "IN_PROGRESS",
  "COLLECTED",
  "AWAITING_PAYMENT",
  "PAID",
  "COMPLETED",
];
const SCHEDULED_OR_LATER: CollectionStatus[] = [
  "SCHEDULED",
  "IN_PROGRESS",
  "COLLECTED",
  "AWAITING_PAYMENT",
  "PAID",
  "COMPLETED",
];
const COLLECTED_OR_LATER: CollectionStatus[] = [
  "COLLECTED",
  "AWAITING_PAYMENT",
  "PAID",
  "COMPLETED",
];

// Builds a status timeline strictly from stored request fields. No timestamps
// or milestones are invented; unknown dates are simply omitted.
function buildTimeline(request: CollectionRequest): TimelineStep[] {
  const status = request.collectionStatus;
  const items = request.items ?? [];
  const processedItems = items.filter((item) => item.processingStatus === "PROCESSED");
  const allProcessed = items.length > 0 && processedItems.length === items.length;
  const processedTimestamps = processedItems
    .map((item) => item.processedAt)
    .filter((value): value is string => Boolean(value))
    .sort();
  const lastProcessedAt = processedTimestamps[processedTimestamps.length - 1] ?? null;
  const firstCollectedAt =
    request.actualWasteRecordedAt ??
    items.map((item) => item.collectedAt).find((value): value is string => Boolean(value)) ??
    null;
  const scheduledTimestamp = request.scheduledAt ?? request.confirmedPickupDate ?? null;
  const scheduledDescription = request.confirmedPickupDate
    ? `Pickup confirmed for ${formatDate(request.confirmedPickupDate)}${request.confirmedPickupTime ? `, ${request.confirmedPickupTime}` : ""}`
    : request.preferredPickupDate
      ? `Preferred: ${formatDate(request.preferredPickupDate)}${request.preferredPickupTime ? `, ${request.preferredPickupTime}` : ""}`
      : undefined;

  const steps: TimelineStep[] = [
    {
      key: "submitted",
      title: "Request submitted",
      description: "Your request was received and is queued for review.",
      timestamp: request.createdAt,
      state: "done",
    },
  ];

  if (status === "REJECTED") {
    steps.push({
      key: "rejected",
      title: "Request rejected",
      description: request.rejectionReason ?? "EcoCycle staff rejected this request.",
      timestamp: request.reviewedAt ?? null,
      state: "failed",
    });
    return steps;
  }

  if (status === "CANCELLED") {
    if (request.reviewedAt) {
      steps.push({
        key: "approved",
        title: "Request approved",
        timestamp: request.reviewedAt,
        state: "done",
      });
    }
    steps.push({
      key: "cancelled",
      title: "Request cancelled",
      description: "This request was cancelled before collection started.",
      timestamp: request.updatedAt,
      state: "done",
    });
    return steps;
  }

  steps.push({
    key: "approved",
    title: "Request approved",
    description: REVIEW_PENDING.includes(status) ? "EcoCycle staff are reviewing your request." : undefined,
    timestamp: AFTER_REVIEW.includes(status) ? request.reviewedAt ?? null : null,
    state: REVIEW_PENDING.includes(status) ? "current" : "done",
  });

  steps.push({
    key: "scheduled",
    title: "Pickup scheduled",
    description: SCHEDULED_OR_LATER.includes(status)
      ? scheduledDescription
      : status === "ASSIGNED" || status === "APPROVED"
        ? "An operator will confirm your pickup schedule."
        : undefined,
    timestamp: SCHEDULED_OR_LATER.includes(status) ? scheduledTimestamp : null,
    state: SCHEDULED_OR_LATER.includes(status)
      ? "done"
      : status === "ASSIGNED" || status === "APPROVED"
        ? "current"
        : "upcoming",
  });

  steps.push({
    key: "collected",
    title: "Waste collected",
    description: COLLECTED_OR_LATER.includes(status)
      ? "The operator recorded the actual collected weight."
      : status === "IN_PROGRESS"
        ? "Collection is in progress."
        : undefined,
    timestamp: COLLECTED_OR_LATER.includes(status) ? firstCollectedAt : null,
    state: COLLECTED_OR_LATER.includes(status)
      ? "done"
      : status === "IN_PROGRESS"
        ? "current"
        : "upcoming",
  });

  const paymentDone = request.paymentStatus === "PAID";
  const paymentDue = !paymentDone && status === "AWAITING_PAYMENT";
  steps.push({
    key: "payment",
    title: "Payment",
    description: paymentDone
      ? "Payment has been confirmed."
      : paymentDue
        ? "Final fee is ready. Complete secure checkout to pay."
        : request.paymentStatus === "PENDING"
          ? "Checkout is in progress."
          : "Payment is requested after the final fee is confirmed.",
    timestamp: paymentDone ? null : request.feeCalculation?.calculatedAt ?? null,
    state: paymentDone ? "done" : paymentDue || request.paymentStatus === "PENDING" ? "current" : "upcoming",
  });

  steps.push({
    key: "processed",
    title: "Recycling processed",
    description: allProcessed
      ? "All collected categories have been processed."
      : processedItems.length > 0
        ? `${processedItems.length} of ${items.length} categories processed.`
        : undefined,
    timestamp: lastProcessedAt,
    state: allProcessed ? "done" : status === "PAID" || processedItems.length > 0 ? "current" : "upcoming",
  });

  steps.push({
    key: "completed",
    title: "Completed",
    description: status === "COMPLETED" ? "This collection request is complete." : undefined,
    timestamp: status === "COMPLETED" ? request.completedAt ?? request.updatedAt : null,
    state: status === "COMPLETED" ? "done" : allProcessed && paymentDone ? "current" : "upcoming",
  });

  return steps;
}

function Timeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="space-y-0">
      {steps.map((step, index) => {
        const dotClass =
          step.state === "done"
            ? "border-[var(--primary)] bg-[var(--primary)] text-white"
            : step.state === "current"
              ? "border-amber-400 bg-amber-50 text-amber-600"
              : step.state === "failed"
                ? "border-red-500 bg-red-500 text-white"
                : "border-[var(--border)] bg-white text-[var(--muted)]";
        const titleClass =
          step.state === "upcoming"
            ? "text-[var(--muted)]"
            : step.state === "failed"
              ? "text-red-700"
              : "text-[var(--foreground)]";
        return (
          <li key={step.key} className="relative flex gap-3 pb-5 last:pb-0">
            {index < steps.length - 1 && (
              <span aria-hidden className="absolute left-[9px] top-5 h-[calc(100%-12px)] w-px bg-[var(--border)]" />
            )}
            <span
              className={`relative z-10 mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] ${dotClass}`}
            >
              {step.state === "done" ? <Icons.checkCircle size={12} /> : step.state === "failed" ? <Icons.close size={12} /> : null}
            </span>
            <div className="min-w-0">
              <p className={`text-sm font-semibold ${titleClass}`}>{step.title}</p>
              {step.timestamp && <p className="mt-0.5 text-xs text-[var(--muted)]">{formatDate(step.timestamp)}</p>}
              {step.description && <p className="mt-0.5 text-xs leading-5 text-[var(--muted)]">{step.description}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function RequestDetails({ requestId }: RequestDetailsProps) {
  const { call, session, isCustomer } = useCustomerApi();
  const loadRequest = useCallback(async () => getCustomerRequest(call, requestId), [call, requestId]);
  const { state, refetch } = useCustomerResource<CollectionRequest>(
    `customer-request:${session?.user?.id ?? "anon"}:${requestId}`,
    loadRequest,
    isCustomer,
  );
  const request = state.status === "success" ? state.data : null;

  return (
    <DashboardShell
      title="Request details"
      description="Track status, schedule, pricing, and recycling outcome for this pickup request."
      actions={
        <Link
          href="/dashboard/requests"
          className="inline-flex items-center rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
        >
          Back to requests
        </Link>
      }
    >
      {state.status === "loading" && <RequestDetailSkeleton label="Loading request details" />}
      {state.status === "error" && (
        <ErrorState message={state.error ?? "Unable to load this request."} onRetry={() => void refetch()} />
      )}

      {state.status === "success" &&
        request &&
        (() => {
          const feeAmount = request.finalAmount ?? request.estimatedAmount;
          const items = request.items ?? [];
          const requestNumber = request.requestNumber ?? formatRequestNumber(request.id);
          const cancellable = canCancelRequest(request);
          const terminal = ["COMPLETED", "CANCELLED", "REJECTED"].includes(request.collectionStatus);
          const timeline = buildTimeline(request);

          return (
            <div className="space-y-6">
              <div className="eco-card p-6">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        label={formatCollectionStatus(request.collectionStatus)}
                        tone={collectionStatusTone(request.collectionStatus)}
                      />
                      <StatusBadge
                        label={formatPaymentStatus(request.paymentStatus)}
                        tone={paymentStatusTone(request.paymentStatus)}
                      />
                    </div>
                    <h2 className="mt-4 text-2xl font-bold tracking-tight text-[var(--foreground)]">
                      {items[0]?.wasteCategory?.name
                        ? `${items[0].wasteCategory.name}${items.length > 1 ? ` +${items.length - 1} more` : ""}`
                        : request.wasteCategory?.name ?? "Collection request"}
                    </h2>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      Request number:{" "}
                      <span className="font-mono font-semibold text-[var(--foreground)]">{requestNumber}</span>
                    </p>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      Reference ID: <span className="font-medium text-gray-700">{request.id}</span>
                    </p>
                    <p className="mt-1 text-sm text-[var(--muted)]">Created {formatDate(request.createdAt)}</p>
                  </div>
                  <div className="flex flex-col items-start gap-3 lg:items-end">
                    <div className="rounded-xl bg-[var(--surface-muted)] px-4 py-3 text-left lg:text-right">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                        {request.finalAmount !== null && request.finalAmount !== undefined
                          ? "Final collection fee"
                          : "Estimated collection fee"}
                      </p>
                      <p className="mt-1 text-2xl font-bold text-[var(--foreground)]">{formatAmount(feeAmount)}</p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {canPayRequest(request) && <PayNowButton requestId={request.id} />}
                      {cancellable && <CancelRequestButton requestId={request.id} onCancelled={() => void refetch()} />}
                    </div>
                  </div>
                </div>

                {request.collectionStatus === "REJECTED" && request.rejectionReason && (
                  <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    <p className="font-semibold">Rejection reason</p>
                    <p className="mt-1">{request.rejectionReason}</p>
                  </div>
                )}
                {!terminal && (
                  <div className="mt-5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-sm text-[var(--muted)]">
                    <span className="font-semibold text-[var(--foreground)]">Next required step: </span>
                    {nextRequiredStep(request.collectionStatus)}
                    {!cancellable && " This request can no longer be cancelled online."}
                  </div>
                )}
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <SectionCard title="Pickup details" description="Where and when the collection was requested.">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Detail label="City or area" value={request.serviceArea?.name ?? "-"} />
                    <Detail
                      label="Assigned operator"
                      value={
                        request.assignedOperator ? (
                          <span>
                            {request.assignedOperator.name}
                            {request.assignedOperator.email && (
                              <span className="mt-0.5 block text-xs text-[var(--muted)]">
                                {request.assignedOperator.email}
                              </span>
                            )}
                          </span>
                        ) : (
                          "Not assigned yet"
                        )
                      }
                    />
                    <Detail
                      label="Preferred schedule"
                      value={`${formatDate(request.preferredPickupDate)}${request.preferredPickupTime ? `, ${request.preferredPickupTime}` : ""}`}
                    />
                    <Detail
                      label="Confirmed schedule"
                      value={
                        request.confirmedPickupDate
                          ? `${formatDate(request.confirmedPickupDate)}${request.confirmedPickupTime ? `, ${request.confirmedPickupTime}` : ""}`
                          : "Not confirmed yet"
                      }
                    />
                    <Detail
                      label="Actual collection time"
                      value={request.actualWasteRecordedAt ? formatDate(request.actualWasteRecordedAt) : "Not recorded"}
                    />
                    <div className="sm:col-span-2">
                      <Detail label="Pickup address" value={request.pickupAddress} />
                    </div>
                    <div className="sm:col-span-2">
                      <Detail label="Waste details" value={request.wasteDetails} />
                    </div>
                    {request.additionalNotes && (
                      <div className="sm:col-span-2">
                        <Detail label="Additional instructions" value={request.additionalNotes} />
                      </div>
                    )}
                  </div>
                </SectionCard>

                <SectionCard title="Status timeline" description="Progress of this request from submission to completion.">
                  <Timeline steps={timeline} />
                </SectionCard>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <SectionCard title="Payment & totals" description="Fee and collection summary.">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Detail label="Estimated collection fee" value={formatAmount(request.estimatedAmount)} />
                    <Detail label="Final collection fee" value={formatAmount(request.finalAmount)} />
                    <Detail label="Payment status" value={formatPaymentStatus(request.paymentStatus)} />
                    <Detail label="Collection status" value={formatCollectionStatus(request.collectionStatus)} />
                  </div>
                  {request.feeCalculation && request.feeCalculation.lineItems.length > 0 && (
                    <div className="mt-5 overflow-x-auto rounded-xl border border-[var(--border)]">
                      <table className="min-w-full divide-y divide-[var(--border)] text-sm">
                        <thead className="bg-[var(--surface-muted)]">
                          <tr>
                            <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Category</th>
                            <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Actual weight</th>
                            <th className="px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Unit price</th>
                            <th className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)] bg-white">
                          {request.feeCalculation.lineItems.map((line, index) => (
                            <tr key={`${line.wasteCategoryId}-${index}`}>
                              <td className="px-3 py-2 font-medium text-[var(--foreground)]">{line.categoryName}</td>
                              <td className="px-3 py-2 text-gray-700">{line.actualCollectedWeight} {line.unit}</td>
                              <td className="px-3 py-2 text-gray-700">{formatAmount(line.pricePerUnit)} / {line.unit}</td>
                              <td className="px-3 py-2 text-right font-medium text-[var(--foreground)]">{formatAmount(line.lineTotal)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {canPayRequest(request) && (
                    <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                      Payment is due. Use the <span className="font-semibold">Pay now</span> button above to complete
                      secure checkout.
                    </div>
                  )}
                </SectionCard>

                <SectionCard title="Collection notes" description="Notes recorded by the operator for each category.">
                  {items.some((item) => item.collectionNotes || item.collectedAt) ? (
                    <ul className="space-y-3">
                      {items.map((item, index) => (
                        <li key={`${item.wasteCategory?.id ?? "item"}-${index}`} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                          <p className="text-sm font-semibold text-[var(--foreground)]">
                            {item.wasteCategory?.name ?? "Category"}
                          </p>
                          <p className="mt-1 text-xs text-[var(--muted)]">
                            {typeof item.actualCollectedWeight === "number"
                              ? `Actual collected: ${item.actualCollectedWeight} ${item.unit}`
                              : "Actual weight not recorded yet"}
                            {item.collectedAt ? ` · Collected ${formatDate(item.collectedAt)}` : ""}
                          </p>
                          <p className="mt-2 text-sm text-gray-700">
                            {item.collectionNotes ? item.collectionNotes : "No collection notes recorded for this category."}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <MiniEmpty
                      title="No collection notes yet"
                      description="Operator notes and recorded weights will appear here after collection."
                    />
                  )}
                </SectionCard>
              </div>

              <SectionCard title="Waste items" description="Categories, estimated quantities, and actual collected weights.">
                {items.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
                    <table className="min-w-full divide-y divide-[var(--border)]">
                      <thead className="bg-[var(--surface-muted)]">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Category</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Estimated</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Unit price</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Actual collected</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Processing</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)] bg-white">
                        {items.map((item, index) => (
                          <tr key={`${item.wasteCategory?.id ?? "item"}-${index}`}>
                            <td className="px-4 py-3 text-sm">
                              <div className="flex items-start gap-3">
                                {item.imageUrl && (
                                  <SafeImage
                                    src={item.imageUrl}
                                    alt={`${item.wasteCategory?.name ?? "Waste"} photo`}
                                    className="h-12 w-12 shrink-0 rounded-lg border border-[var(--border)] object-cover"
                                    fallback={
                                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--primary)]">
                                        <Icons.recycle size={16} />
                                      </span>
                                    }
                                  />
                                )}
                                <div className="min-w-0">
                                  <p className="font-medium text-[var(--foreground)]">
                                    {item.wasteCategory?.name ?? "Category"}
                                  </p>
                                  {item.description && (
                                    <p className="mt-0.5 text-xs text-[var(--muted)]">{item.description}</p>
                                  )}
                                  <p className="mt-0.5 text-xs text-[var(--muted)]">{formatRequestItemLine(item)}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-700">
                              {typeof item.estimatedLineTotal === "number"
                                ? formatAmount(item.estimatedLineTotal)
                                : "—"}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-700">
                              {typeof item.estimatedPricePerUnit === "number" ? (
                                <>
                                  {formatAmount(item.estimatedPricePerUnit)}
                                  <span className="block text-xs text-[var(--muted)]">per {item.unit}</span>
                                </>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-700">
                              {typeof item.actualCollectedWeight === "number"
                                ? `${item.actualCollectedWeight} ${item.unit}`
                                : "—"}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-700">
                              {item.processingStatus === "PROCESSED" ? "Processed" : "Not processed"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <MiniEmpty
                    title="No item details"
                    description="This request does not have itemized category details."
                  />
                )}
              </SectionCard>

              <SectionCard title="Recycling summary" description="Outcome recorded after collection and processing.">
                {items.some((i) => i.processingStatus === "PROCESSED") ? (
                  <div className="space-y-3">
                    {items
                      .filter((i) => i.processingStatus === "PROCESSED")
                      .map((item, idx) => (
                        <div key={idx} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                          <p className="font-medium text-[var(--foreground)]">
                            {item.wasteCategory?.name ?? "Category"}
                          </p>
                          <div className="mt-3 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                            <div>
                              <p className="text-xs uppercase tracking-wide text-[var(--muted)]">Recyclable</p>
                              <p className="mt-1 font-medium">
                                {typeof item.recyclableQuantity === "number"
                                  ? `${item.recyclableQuantity} ${item.unit}`
                                  : "—"}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs uppercase tracking-wide text-[var(--muted)]">Non-recyclable</p>
                              <p className="mt-1 font-medium">
                                {typeof item.nonRecyclableQuantity === "number"
                                  ? `${item.nonRecyclableQuantity} ${item.unit}`
                                  : "—"}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs uppercase tracking-wide text-[var(--muted)]">Processed at</p>
                              <p className="mt-1 font-medium">
                                {item.processedAt ? formatDate(item.processedAt) : "—"}
                              </p>
                            </div>
                            <div>
                              <p className="text-xs uppercase tracking-wide text-[var(--muted)]">Recycling center</p>
                              <p className="mt-1 font-medium">{item.recyclingCenterName ?? "—"}</p>
                            </div>
                          </div>
                          {item.processingNotes && (
                            <p className="mt-3 text-sm text-[var(--muted)]">Notes: {item.processingNotes}</p>
                          )}
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-5 py-8 text-center">
                    <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[var(--primary)] shadow-sm">
                      <Icons.recycle size={18} />
                    </span>
                    <p className="mt-3 text-sm font-medium text-[var(--foreground)]">No recycling result yet</p>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      Results will appear after the request is collected, paid, and processed.
                    </p>
                  </div>
                )}
              </SectionCard>
            </div>
          );
        })()}
    </DashboardShell>
  );
}
