"use client";

import type { ReactNode } from "react";
import { SafeImage } from "@/components/ui/safe-image";
import type { AdminCollectionRequestDetail, AdminPayment, AdminRequestItem } from "@/lib/admin-api";
import {
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
  formatPaymentStatus,
  formatQuantityWithUnit,
  formatRequestNumber,
  paymentStatusTone,
} from "@/lib/request-display";

const formatDateTime = (value: string | null | undefined): string => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date);
};

const formatDateOnly = (value: string | null | undefined): string => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(date);
};

const PAYMENT_RECORD_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending",
  PROCESSING: "Processing",
  SUCCEEDED: "Succeeded",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
};

const PAYMENT_RECORD_TONES: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  PROCESSING: "bg-sky-50 text-sky-700",
  SUCCEEDED: "bg-green-50 text-green-700",
  FAILED: "bg-red-50 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-600",
  REFUNDED: "bg-slate-100 text-slate-700",
};

function DetailSection({
  index,
  title,
  description,
  children,
}: {
  index: number;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[var(--border)] bg-white p-4" aria-label={title}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[11px] font-bold text-[var(--primary)]">
          {index}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-[var(--foreground)]">{title}</h3>
          {description && <p className="mt-0.5 text-xs text-[var(--muted)]">{description}</p>}
          <div className="mt-3">{children}</div>
        </div>
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-gray-800">{children}</dd>
    </div>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--muted)]">{children}</p>
  );
}

function hasActualWeight(item: AdminRequestItem): item is AdminRequestItem & { actualCollectedWeight: number } {
  return typeof item.actualCollectedWeight === "number" && Number.isFinite(item.actualCollectedWeight);
}

/* ------------------------------------------------------------------ */
/* 9. Status timeline                                                  */
/* ------------------------------------------------------------------ */

type TimelineStepState = "completed" | "current" | "upcoming" | "terminal";

interface TimelineStep {
  key: string;
  label: string;
  state: TimelineStepState;
  detail: string;
  timestamp: string | null;
}

// Ordered pipeline: REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED.
// Legacy statuses map onto the nearest canonical step. Future steps are never marked completed.
const buildTimeline = (detail: AdminCollectionRequestDetail, payments: AdminPayment[] | null): TimelineStep[] => {
  const status = detail.collectionStatus;
  const reachedIndex: Record<typeof status, number> = {
    PENDING: 0,
    REQUESTED: 0,
    APPROVED: 1,
    ASSIGNED: 2,
    SCHEDULED: 2,
    IN_PROGRESS: 2,
    COLLECTED: 3,
    AWAITING_PAYMENT: 4,
    PAID: 5,
    COMPLETED: 6,
    REJECTED: 0,
    CANCELLED: 0,
  };
  const index = reachedIndex[status] ?? 0;
  const isTerminal = status === "REJECTED" || status === "CANCELLED";
  const paidPayment = (payments ?? []).find((p) => p.paymentStatus === "SUCCEEDED");
  const scheduledDisplay = detail.confirmedPickupDate
    ? `${formatDateTime(detail.confirmedPickupDate)}${detail.confirmedPickupTime ? ` · ${detail.confirmedPickupTime}` : ""}`
    : detail.scheduledAt
      ? formatDateTime(detail.scheduledAt)
      : detail.preferredPickupDate
        ? `${formatDateTime(detail.preferredPickupDate)} (preferred)`
        : null;

  const steps: Array<Omit<TimelineStep, "state"> & { done: boolean }> = [
    {
      key: "REQUESTED",
      label: "Requested",
      done: true,
      detail: "Request submitted by the customer.",
      timestamp: detail.createdAt,
    },
    {
      key: "APPROVED",
      label: "Approved",
      done: index >= 1,
      detail: detail.reviewedAt ? "Reviewed by an administrator." : "Awaiting admin review.",
      timestamp: detail.reviewedAt ?? null,
    },
    {
      key: "SCHEDULED",
      label: "Scheduled",
      done: index >= 2,
      detail: detail.assignedOperator
        ? `Operator: ${detail.assignedOperator.name}`
        : "No operator assigned yet.",
      timestamp: scheduledDisplay,
    },
    {
      key: "COLLECTED",
      label: "Collected",
      done: index >= 3,
      detail: "Actual weights are recorded after pickup.",
      timestamp: detail.actualWasteRecordedAt ?? null,
    },
    {
      key: "AWAITING_PAYMENT",
      label: "Awaiting payment",
      done: index >= 4,
      detail:
        detail.finalAmount !== null || detail.feeCalculation
          ? `Fee due: ${formatAmount(detail.finalAmount ?? detail.feeCalculation?.totalAmount ?? null)}`
          : "Final fee has not been calculated yet.",
      timestamp: detail.feeCalculation?.calculatedAt ?? null,
    },
    {
      key: "PAID",
      label: "Paid",
      done: index >= 5 || detail.paymentStatus === "PAID",
      detail: detail.paymentStatus === "PAID" ? "Payment confirmed." : "Payment pending or not started.",
      timestamp: paidPayment?.paidAt ?? null,
    },
    {
      key: "COMPLETED",
      label: "Completed",
      done: index >= 6,
      detail: "All categories processed and the request is closed.",
      timestamp: null,
    },
  ];

  const timeline: TimelineStep[] = steps.map((step, i) => {
    if (!step.done) return { ...step, state: "upcoming" };
    if (i === index && !isTerminal) return { ...step, state: "current" };
    return { ...step, state: "completed" };
  });

  if (isTerminal) {
    timeline.push({
      key: status,
      label: status === "REJECTED" ? "Rejected" : "Cancelled",
      state: "terminal",
      detail:
        status === "REJECTED"
          ? detail.rejectionReason
            ? `Reason: ${detail.rejectionReason}`
            : "Request was rejected."
          : "Request was cancelled by the customer.",
      timestamp: null,
    });
  }

  return timeline;
};

function StatusTimeline({ detail, payments }: { detail: AdminCollectionRequestDetail; payments: AdminPayment[] | null }) {
  const steps = buildTimeline(detail, payments);
  return (
    <ol className="space-y-0" aria-label="Request status timeline">
      {steps.map((step, i) => {
        const dot =
          step.state === "completed"
            ? "bg-[var(--primary)] text-white"
            : step.state === "current"
              ? "bg-[var(--primary)] text-white ring-4 ring-[var(--ring)]"
              : step.state === "terminal"
                ? "bg-red-600 text-white"
                : "bg-[var(--surface-muted)] text-[var(--muted)] border border-[var(--border)]";
        const isLast = i === steps.length - 1;
        return (
          <li key={step.key} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${dot}`}
                aria-hidden="true"
              >
                {step.state === "completed" ? "✓" : step.state === "terminal" ? "✕" : i + 1}
              </span>
              {!isLast && (
                <span
                  className={`my-1 w-0.5 flex-1 ${step.state === "completed" ? "bg-[var(--primary)]/40" : "bg-[var(--border)]"}`}
                  aria-hidden="true"
                />
              )}
            </div>
            <div className={`min-w-0 flex-1 pb-4 ${isLast ? "pb-0" : ""}`}>
              <div className="flex flex-wrap items-center gap-2">
                <p
                  className={`text-sm font-semibold ${
                    step.state === "upcoming" ? "text-[var(--muted)]" : "text-[var(--foreground)]"
                  }`}
                >
                  {step.label}
                </p>
                {step.state === "current" && (
                  <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--primary)]">
                    Current
                  </span>
                )}
                {step.state === "upcoming" && (
                  <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--muted)]">
                    Pending
                  </span>
                )}
                {step.state === "terminal" && (
                  <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                    Final
                  </span>
                )}
              </div>
              <p className={`mt-0.5 text-xs ${step.state === "upcoming" ? "text-[var(--muted)]" : "text-gray-700"}`}>
                {step.detail}
              </p>
              {step.timestamp && step.state !== "upcoming" && (
                <p className="mt-0.5 text-[11px] text-[var(--muted)]">{step.timestamp}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* Waste info + recycling info (per category)                          */
/* ------------------------------------------------------------------ */

function WasteInfoBlock({ detail }: { detail: AdminCollectionRequestDetail }) {
  const items = detail.items ?? [];
  const feeLines = detail.feeCalculation?.lineItems ?? [];
  return (
    <div className="space-y-3">
      {detail.wasteDetails && (
        <div className="rounded-lg bg-[var(--surface-muted)] p-3 text-sm">
          <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">Customer waste description</p>
          <p className="mt-1 whitespace-pre-wrap text-gray-700">{detail.wasteDetails}</p>
        </div>
      )}
      {items.length === 0 ? (
        <EmptyNote>No itemized categories were recorded for this request.</EmptyNote>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
          <table className="min-w-[640px] w-full text-xs">
            <thead className="bg-[var(--surface-muted)] text-left text-[var(--muted)]">
              <tr>
                <th className="px-3 py-2 font-semibold">Category</th>
                <th className="px-3 py-2 font-semibold">Requested qty</th>
                <th className="px-3 py-2 font-semibold">Est. weight</th>
                <th className="px-3 py-2 font-semibold">Actual collected</th>
                <th className="px-3 py-2 font-semibold">Price / unit</th>
                <th className="px-3 py-2 text-right font-semibold">Est. line total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {items.map((item, index) => (
                <tr key={`${item.wasteCategory?.id ?? "cat"}-${index}`} className="align-top">
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <SafeImage
                        src={item.imageUrl ?? item.wasteCategory?.imageUrl ?? null}
                        alt={item.wasteCategory?.name ?? "Waste category"}
                        className="h-9 w-9 shrink-0 rounded-md object-cover"
                        fallback={
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--surface-muted)] text-[10px] font-semibold text-[var(--muted)]">
                            {(item.wasteCategory?.name ?? "?").slice(0, 2).toUpperCase()}
                          </span>
                        }
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--foreground)]">{item.wasteCategory?.name ?? "Unknown category"}</p>
                        {item.description && <p className="mt-0.5 text-[11px] text-[var(--muted)]">{item.description}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-gray-700">{formatQuantityWithUnit(item.quantity, item.unit)}</td>
                  <td className="px-3 py-2.5 text-gray-700">
                    {formatQuantityWithUnit(item.quantity, item.unit)}
                  </td>
                  <td className="px-3 py-2.5 text-gray-700">
                    {item.actualCollectedWeight === null ? "Not recorded" : formatQuantityWithUnit(item.actualCollectedWeight, item.unit)}
                  </td>
                  <td className="px-3 py-2.5 text-gray-700">
                    {item.estimatedPricePerUnit === null || item.estimatedPricePerUnit === undefined
                      ? "No price snapshot"
                      : `${formatAmount(item.estimatedPricePerUnit)} per ${item.unit}`}
                  </td>
                  <td className="px-3 py-2.5 text-right font-medium text-[var(--foreground)]">
                    {item.estimatedLineTotal === null || item.estimatedLineTotal === undefined
                      ? "-"
                      : formatAmount(item.estimatedLineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <dl className="grid gap-3 sm:grid-cols-2">
        <Field label="Estimated fee">
          <span className="font-semibold">{formatAmount(detail.estimatedAmount)}</span>
        </Field>
        <Field label="Final fee">
          <span className="font-semibold">{formatAmount(detail.finalAmount)}</span>
        </Field>
      </dl>
      {detail.feeCalculation && (
        <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs">
          <p className="font-semibold text-blue-900">
            Saved fee snapshot · {formatAmount(detail.feeCalculation.totalAmount)} {detail.feeCalculation.currency}
          </p>
          <p className="mt-0.5 text-blue-700">
            Calculated {formatDateTime(detail.feeCalculation.calculatedAt)} from actual collected weight and saved category prices.
          </p>
          {feeLines.length > 0 && (
            <div className="mt-2 overflow-x-auto">
              <table className="min-w-[420px] w-full text-[11px]">
                <thead>
                  <tr className="border-b border-blue-200 text-left text-blue-700">
                    <th className="py-1.5 pr-3 font-semibold">Category</th>
                    <th className="py-1.5 pr-3 font-semibold">Actual weight</th>
                    <th className="py-1.5 pr-3 font-semibold">Price / unit</th>
                    <th className="py-1.5 text-right font-semibold">Line total</th>
                  </tr>
                </thead>
                <tbody>
                  {feeLines.map((line, i) => (
                    <tr key={`${line.wasteCategoryId}-${i}`} className="border-b border-blue-100 last:border-0">
                      <td className="py-1.5 pr-3 text-[var(--foreground)]">{line.categoryName}</td>
                      <td className="py-1.5 pr-3 text-gray-800">{line.actualCollectedWeight} {line.unit}</td>
                      <td className="py-1.5 pr-3 text-gray-800">{formatAmount(line.pricePerUnit)} / {line.unit}</td>
                      <td className="py-1.5 text-right text-gray-800">{formatAmount(line.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RecyclingInfoBlock({ detail }: { detail: AdminCollectionRequestDetail }) {
  const items = detail.items ?? [];
  if (items.length === 0) {
    return <EmptyNote>No categories to process yet.</EmptyNote>;
  }
  return (
    <div className="space-y-2.5">
      {items.map((item, index) => (
        <div key={`${item.wasteCategory?.id ?? "cat"}-${index}`} className="rounded-lg border border-[var(--border)] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--foreground)]">{item.wasteCategory?.name ?? "Unknown category"}</p>
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                item.processingStatus === "PROCESSED" ? "bg-[#e7f3ec] text-[#1f7a55]" : "bg-amber-50 text-amber-700"
              }`}
            >
              {item.processingStatus === "PROCESSED" ? "Processed" : "Not processed"}
            </span>
          </div>
          <dl className="mt-2 grid gap-2 text-xs sm:grid-cols-3">
            <Field label="Actual collected">
              {hasActualWeight(item) ? formatQuantityWithUnit(item.actualCollectedWeight, item.unit) : "Not recorded"}
            </Field>
            <Field label="Recyclable">
              {item.recyclableQuantity === null ? "-" : formatQuantityWithUnit(item.recyclableQuantity, item.unit)}
            </Field>
            <Field label="Non-recyclable">
              {item.nonRecyclableQuantity === null ? "-" : formatQuantityWithUnit(item.nonRecyclableQuantity, item.unit)}
            </Field>
            <Field label="Recycling center">{item.recyclingCenterName ?? "-"}</Field>
            <Field label="Processing notes">{item.processingNotes ?? "-"}</Field>
            <Field label="Processed at">{item.processedAt ? formatDateTime(item.processedAt) : "-"}</Field>
          </dl>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 8-section admin request details view                                */
/* ------------------------------------------------------------------ */

export function AdminRequestDetailsView({
  detail,
  payments,
  paymentsLoading,
  paymentsError,
}: {
  detail: AdminCollectionRequestDetail;
  payments: AdminPayment[] | null;
  paymentsLoading: boolean;
  paymentsError: string;
}) {
  const collectedItems = (detail.items ?? []).filter(hasActualWeight);
  const latestCollectionNote =
    [...(detail.items ?? [])].reverse().find((item) => item.collectionNotes)?.collectionNotes ?? null;

  return (
    <div className="space-y-3">
      <DetailSection index={1} title="Request information" description="Core identifiers and current state.">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Field label="Request number">
            <span className="font-mono text-xs font-semibold">{detail.id}</span>
            <span className="ml-1 text-[11px] text-[var(--muted)]">({formatRequestNumber(detail.id)})</span>
          </Field>
          <Field label="Created">
            {formatDateTime(detail.createdAt)}
          </Field>
          <Field label="Request status">
            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${collectionStatusTone(detail.collectionStatus)}`}>
              {formatCollectionStatus(detail.collectionStatus)}
            </span>
          </Field>
          <Field label="Payment status">
            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${paymentStatusTone(detail.paymentStatus)}`}>
              {formatPaymentStatus(detail.paymentStatus)}
            </span>
          </Field>
        </dl>
      </DetailSection>

      <DetailSection index={2} title="Customer information" description="Who submitted this request.">
        {detail.customer ? (
          <dl className="grid gap-3 sm:grid-cols-3">
            <Field label="Name">{detail.customer.name}</Field>
            <Field label="Email">{detail.customer.email ?? "-"}</Field>
            <Field label="Phone">{detail.customer.phoneNumber ?? "-"}</Field>
          </dl>
        ) : (
          <EmptyNote>Customer record is no longer available.</EmptyNote>
        )}
      </DetailSection>

      <DetailSection index={3} title="Waste details" description="Categories, weights, saved prices and fees.">
        <WasteInfoBlock detail={detail} />
      </DetailSection>

      <DetailSection index={4} title="Pickup information" description="Where and when the pickup happens.">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Field label="Pickup address">{detail.pickupAddress}</Field>
          <Field label="City / area">
            {detail.serviceArea
              ? `${detail.serviceArea.name}${detail.serviceArea.cityOrDistrict ? ` · ${detail.serviceArea.cityOrDistrict}` : ""}`
              : "Not specified"}
          </Field>
          <Field label="Preferred pickup date">{formatDateOnly(detail.preferredPickupDate)}</Field>
          <Field label="Preferred time slot">{detail.preferredPickupTime ?? "-"}</Field>
          <Field label="Confirmed pickup date">
            {detail.confirmedPickupDate ? formatDateOnly(detail.confirmedPickupDate) : "Not confirmed"}
          </Field>
          <Field label="Confirmed time slot">{detail.confirmedPickupTime ?? "-"}</Field>
          <Field label="Customer instructions / notes">
            {detail.additionalNotes && detail.additionalNotes.trim().length > 0 ? detail.additionalNotes : "None provided"}
          </Field>
        </dl>
      </DetailSection>

      <DetailSection index={5} title="Operator information" description="Who is handling the pickup.">
        {detail.assignedOperator ? (
          <dl className="grid gap-3 sm:grid-cols-2">
            <Field label="Name">{detail.assignedOperator.name}</Field>
            <Field label="Status">{detail.assignedOperator.isActive === false ? "Inactive" : "Active"}</Field>
            <Field label="Email">{detail.assignedOperator.email || "-"}</Field>
            <Field label="Phone">{detail.assignedOperator.phoneNumber ?? "-"}</Field>
          </dl>
        ) : (
          <EmptyNote>No operator has been assigned to this request yet.</EmptyNote>
        )}
        {(detail.confirmedPickupDate || detail.scheduledAt) && (
          <p className="mt-3 rounded-lg bg-[var(--surface-muted)] px-3 py-2 text-xs text-gray-700">
            Scheduled pickup:{" "}
            <span className="font-medium text-[var(--foreground)]">
              {formatDateTime(detail.confirmedPickupDate ?? detail.scheduledAt)}
              {detail.confirmedPickupTime ? ` · ${detail.confirmedPickupTime}` : ""}
            </span>
          </p>
        )}
      </DetailSection>

      <DetailSection index={6} title="Collection information" description="What was recorded after pickup.">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Field label="Actual collection date">
            {detail.actualWasteRecordedAt ? formatDateTime(detail.actualWasteRecordedAt) : "Not recorded"}
          </Field>
          <Field label="Categories collected">
            {collectedItems.length > 0 ? `${collectedItems.length} of ${detail.items?.length ?? 0} recorded` : "None recorded"}
          </Field>
          <Field label="Collection notes">{latestCollectionNote ?? "-"}</Field>
        </dl>
        <div className="mt-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">Collection proof image</p>
          {detail.collectionProofImageUrl ? (
            <a
              href={detail.collectionProofImageUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1 block w-fit rounded-lg border border-[var(--border)] p-1 hover:border-[var(--primary)]"
              title="Open collection proof in a new tab"
            >
              <SafeImage
                src={detail.collectionProofImageUrl}
                alt="Collection proof"
                className="h-32 w-auto max-w-full rounded-md object-cover"
                fallback={
                  <span className="inline-flex h-16 items-center px-4 text-xs font-semibold text-[var(--primary)]">
                    View collection proof →
                  </span>
                }
              />
            </a>
          ) : (
            <div className="mt-1">
              <EmptyNote>No collection proof uploaded.</EmptyNote>
            </div>
          )}
        </div>
      </DetailSection>

      <DetailSection index={7} title="Payment information" description="Payment record for this request (read-only).">
        {paymentsLoading ? (
          <EmptyNote>Loading payment records…</EmptyNote>
        ) : paymentsError ? (
          <p className="text-sm text-red-700">{paymentsError}</p>
        ) : !payments || payments.length === 0 ? (
          <EmptyNote>No payment record found for this request.</EmptyNote>
        ) : (
          <div className="space-y-2.5">
            {payments.map((pmt) => (
              <div key={pmt.id} className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[var(--foreground)]">
                      {formatAmount(pmt.amount)} {pmt.currency}
                    </p>
                    <p className="text-[11px] text-[var(--muted)]">Payment ID: <span className="font-mono">{pmt.id}</span></p>
                  </div>
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      PAYMENT_RECORD_TONES[pmt.paymentStatus] ?? "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {PAYMENT_RECORD_STATUS_LABELS[pmt.paymentStatus] ?? pmt.paymentStatus}
                  </span>
                </div>
                <dl className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                  <Field label="Transaction ID">
                    {pmt.transactionId ? <span className="break-all font-mono text-[11px]">{pmt.transactionId}</span> : "Not recorded"}
                  </Field>
                  <Field label="Method">{pmt.paymentMethod ?? "Not recorded"}</Field>
                  <Field label="Payment date">{pmt.paidAt ? formatDateTime(pmt.paidAt) : "Not paid yet"}</Field>
                  <Field label="Created">{formatDateTime(pmt.createdAt)}</Field>
                </dl>
              </div>
            ))}
          </div>
        )}
      </DetailSection>

      <DetailSection index={8} title="Recycling information" description="Per-category processing after payment.">
        <RecyclingInfoBlock detail={detail} />
      </DetailSection>

      <DetailSection index={9} title="Status timeline" description="Progress through the collection workflow.">
        <StatusTimeline detail={detail} payments={payments} />
      </DetailSection>
    </div>
  );
}
