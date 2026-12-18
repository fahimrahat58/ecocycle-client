"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import OperatorShell from "@/components/operator/operator-shell";
import { ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  getOperatorAssignment,
  recordOperatorCollectedWeights,
  updateOperatorAssignmentStatus,
  type OperatorAssignment,
  type OperatorUpdatableStatus,
} from "@/lib/operator-api";
import type { FeeCalculation, RequestItem } from "@/lib/customer-api";
import {
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
  formatDate,
  formatPaymentStatus,
  paymentStatusTone,
} from "@/lib/request-display";

interface RequestDetailsProps {
  requestId: string;
}

interface WeightDraft {
  actualCollectedWeight: string;
  collectionNotes: string;
}

type ActionConfig = {
  label: string;
  loadingLabel: string;
  nextStatus: OperatorUpdatableStatus;
  confirmMessage?: string;
};

const emptyWeightDraft = (): WeightDraft => ({
  actualCollectedWeight: "",
  collectionNotes: "",
});

const getCategoryId = (item: RequestItem): string => item.wasteCategory?.id ?? "";

const getActionConfig = (
  status: OperatorAssignment["collectionStatus"],
): ActionConfig | null => {
  if (status === "ASSIGNED") {
    return {
      label: "Start collection",
      loadingLabel: "Starting collection...",
      nextStatus: "IN_PROGRESS",
    };
  }

  if (status === "IN_PROGRESS") {
    return {
      label: "Mark as collected",
      loadingLabel: "Marking as collected...",
      nextStatus: "COLLECTED",
      confirmMessage:
        "Mark this request as collected? Confirm only if the waste has been physically collected.",
    };
  }

  return null;
};

function RequestItemsSummary({ items }: { items: RequestItem[] }) {
  if (items.length === 0) {
    return (
      <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-600">
        No itemized categories were recorded for this request.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b text-left text-gray-500">
            <th className="py-2 pr-3 font-semibold">Category</th>
            <th className="py-2 pr-3 font-semibold">Requested</th>
            <th className="py-2 pr-3 font-semibold">Actual collected</th>
            <th className="py-2 pr-3 font-semibold">Recyclable</th>
            <th className="py-2 pr-3 font-semibold">Non-recyclable</th>
            <th className="py-2 pr-3 font-semibold">Processing</th>
            <th className="py-2 font-semibold">Results</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr
              key={`${getCategoryId(item) || "category"}-${index}`}
              className="border-b align-top last:border-0"
            >
              <td className="py-2 pr-3 font-medium text-gray-900">
                {item.wasteCategory?.name ?? "Category unavailable"}
              </td>
              <td className="py-2 pr-3 text-gray-700">
                {item.quantity} {item.unit}
              </td>
              <td className="py-2 pr-3 text-gray-700">
                {item.actualCollectedWeight ?? "—"}
                {item.actualCollectedWeight !== null ? ` ${item.unit}` : ""}
              </td>
              <td className="py-2 pr-3 text-gray-700">
                {item.recyclableQuantity ?? "—"}
              </td>
              <td className="py-2 pr-3 text-gray-700">
                {item.nonRecyclableQuantity ?? "—"}
              </td>
              <td className="py-2 pr-3 text-gray-700">
                {item.processingStatus === "PROCESSED" ? "Processed" : "Not processed"}
                {item.processedAt && (
                  <span className="block text-xs text-gray-500">
                    {formatDate(item.processedAt)}
                  </span>
                )}
              </td>
              <td className="py-2 text-gray-700">
                {item.recyclingCenterName && (
                  <span className="block">
                    <span className="font-medium">Center:</span>{" "}
                    {item.recyclingCenterName}
                  </span>
                )}
                {item.processingNotes && (
                  <span className="block">
                    <span className="font-medium">Processing notes:</span>{" "}
                    {item.processingNotes}
                  </span>
                )}
                {item.collectionNotes && (
                  <span className="block">
                    <span className="font-medium">Collection notes:</span>{" "}
                    {item.collectionNotes}
                  </span>
                )}
                {!item.recyclingCenterName &&
                  !item.processingNotes &&
                  !item.collectionNotes && <span>—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FeeSnapshot({ fee }: { fee: FeeCalculation | null | undefined }) {
  if (!fee) {
    return null;
  }

  return (
    <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm">
      <p className="font-semibold text-blue-900">Backend fee calculation</p>
      <p className="mt-1 text-blue-800">
        Total: <span className="font-semibold">{formatAmount(fee.totalAmount)} {fee.currency}</span>
      </p>
      <p className="mt-1 text-xs text-blue-700">
        Calculated {formatDate(fee.calculatedAt)} · {fee.basis === "MANUAL" ? "manual basis" : "actual collected weight"} · Read-only for operators.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full text-xs">
          <thead>
            <tr className="border-b border-blue-200 text-left text-blue-700">
              <th className="py-2 pr-3 font-semibold">Category</th>
              <th className="py-2 pr-3 font-semibold">Actual weight</th>
              <th className="py-2 pr-3 font-semibold">Price / unit</th>
              <th className="py-2 font-semibold">Line total</th>
            </tr>
          </thead>
          <tbody>
            {fee.lineItems.map((line, index) => (
              <tr
                key={`${line.wasteCategoryId}-${index}`}
                className="border-b border-blue-100 last:border-0"
              >
                <td className="py-2 pr-3 text-gray-900">{line.categoryName}</td>
                <td className="py-2 pr-3 text-gray-800">
                  {line.actualCollectedWeight} {line.unit}
                </td>
                <td className="py-2 pr-3 text-gray-800">
                  {formatAmount(line.pricePerUnit)}
                </td>
                <td className="py-2 text-gray-800">{formatAmount(line.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function OperatorRequestDetails({ requestId }: RequestDetailsProps) {
  const { call, session, isOperator } = useOperatorApi();
  const [updating, setUpdating] = useState(false);
  const [recordingWeights, setRecordingWeights] = useState(false);
  const [weightDrafts, setWeightDrafts] = useState<Record<string, WeightDraft>>({});
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const loadRequest = useCallback(
    async () => getOperatorAssignment(call, requestId),
    [call, requestId],
  );

  const { state, refetch } = useCustomerResource<OperatorAssignment>(
    `operator-request:${session?.user?.id ?? "anonymous"}:${requestId}`,
    loadRequest,
    isOperator,
  );
  const request = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  useEffect(() => {
    if (!request) {
      setWeightDrafts({});
      return;
    }

    const drafts: Record<string, WeightDraft> = {};

    for (const item of request.items ?? []) {
      const categoryId = getCategoryId(item);

      if (!categoryId) {
        continue;
      }

      drafts[categoryId] = {
        actualCollectedWeight:
          item.actualCollectedWeight !== null
            ? String(item.actualCollectedWeight)
            : "",
        collectionNotes: item.collectionNotes ?? "",
      };
    }

    setWeightDrafts(drafts);
  }, [request]);

  const busy = updating || recordingWeights;
  const items = request?.items ?? [];
  const canRecordWeights = request
    ? request.collectionStatus === "IN_PROGRESS" ||
      request.collectionStatus === "COLLECTED"
    : false;
  const recordableItems = canRecordWeights
    ? items.filter(
        (item) =>
          item.processingStatus !== "PROCESSED" && Boolean(getCategoryId(item)),
      )
    : [];

  const setWeightDraft = (categoryId: string, patch: Partial<WeightDraft>) => {
    setWeightDrafts((current) => ({
      ...current,
      [categoryId]: { ...(current[categoryId] ?? emptyWeightDraft()), ...patch },
    }));
  };

  const handleStatusUpdate = async (action: ActionConfig) => {
    if (busy) {
      return;
    }

    if (action.confirmMessage) {
      const confirmed = window.confirm(action.confirmMessage);
      if (!confirmed) {
        return;
      }
    }

    setUpdating(true);
    setActionError("");
    setActionSuccess("");

    try {
      await updateOperatorAssignmentStatus(call, requestId, action.nextStatus);
      await refetch();
      setActionSuccess(
        action.nextStatus === "IN_PROGRESS"
          ? "Collection started. The request is now in progress."
          : "Collection marked as collected.",
      );
    } catch (caught) {
      setActionError(getApiMessage(caught));
      try {
        await refetch();
      } catch {
        // The original update error is already shown.
      }
    } finally {
      setUpdating(false);
    }
  };

  const handleRecordWeights = async () => {
    if (!request || busy) {
      return;
    }

    setActionError("");
    setActionSuccess("");

    const entries = recordableItems.map((item) => {
      const categoryId = getCategoryId(item);
      const draft = weightDrafts[categoryId] ?? emptyWeightDraft();

      return {
        categoryId,
        name: item.wasteCategory?.name ?? "Unknown category",
        weight: Number(draft.actualCollectedWeight.trim()),
        notes: draft.collectionNotes.trim(),
      };
    });

    if (entries.length === 0) {
      setActionError("No unprocessed items are available for recording weights.");
      return;
    }

    for (const entry of entries) {
      if (
        !Number.isFinite(entry.weight) ||
        entry.weight <= 0 ||
        entry.weight > 1_000_000
      ) {
        setActionError(
          `Enter a valid collected weight for ${entry.name} (greater than 0).`,
        );
        return;
      }
    }

    setRecordingWeights(true);

    try {
      await recordOperatorCollectedWeights(
        call,
        requestId,
        entries.map((entry) => ({
          wasteCategory: entry.categoryId,
          actualCollectedWeight: entry.weight,
          ...(entry.notes ? { collectionNotes: entry.notes } : {}),
        })),
      );
      await refetch();
      setActionSuccess("Collected weights recorded successfully.");
    } catch (caught) {
      setActionError(getApiMessage(caught));
      try {
        await refetch();
      } catch {
        // The original recording error is already shown.
      }
    } finally {
      setRecordingWeights(false);
    }
  };

  const action = request ? getActionConfig(request.collectionStatus) : null;

  return (
    <OperatorShell
      title="Assignment details"
      description="Review the assignment and update collection progress when appropriate."
      actions={
        <Link
          href="/operator/dashboard/requests"
          className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
        >
          Back to assignments
        </Link>
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : loading || !request ? (
        <LoadingState label="Loading assignment details..." />
      ) : (
        <div className="space-y-6">
          {actionSuccess && (
            <div
              role="status"
              className="rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
            >
              {actionSuccess}
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {actionError}
            </div>
          )}

          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs text-gray-500">Request ID</p>
                <p className="break-all font-mono text-sm font-semibold text-gray-800">
                  {request.id}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <StatusBadge
                  label={formatCollectionStatus(request.collectionStatus)}
                  tone={collectionStatusTone(request.collectionStatus)}
                />
                <StatusBadge
                  label={formatPaymentStatus(request.paymentStatus)}
                  tone={paymentStatusTone(request.paymentStatus)}
                />
              </div>
            </div>

            <dl className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-sm text-gray-500">Customer</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {request.customer?.name ?? "Customer unavailable"}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Waste category</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {request.wasteCategory?.name ?? "Category unavailable"}
                  {items.length > 1 ? (
                    <span className="text-gray-500"> (+{items.length - 1} more)</span>
                  ) : null}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Collection address</dt>
                <dd className="mt-1 font-medium text-gray-800">{request.pickupAddress}</dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Legacy quantity</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {request.quantity} {request.unit}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Preferred date</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {formatDate(request.preferredPickupDate)}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Preferred time</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {request.preferredPickupTime}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Final amount</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {formatAmount(request.finalAmount)}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Created</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {formatDate(request.createdAt)}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Last updated</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {formatDate(request.updatedAt)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 border-t pt-6">
              <p className="text-sm text-gray-500">Waste description</p>
              <p className="mt-1 whitespace-pre-wrap text-gray-800">{request.wasteDetails}</p>
            </div>

            {request.additionalNotes && (
              <div className="mt-4">
                <p className="text-sm text-gray-500">Additional notes</p>
                <p className="mt-1 whitespace-pre-wrap text-gray-800">
                  {request.additionalNotes}
                </p>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              Requested categories & processing
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              Requested amounts, recorded weights, and processing results are read-only here.
            </p>
            <div className="mt-4">
              <RequestItemsSummary items={items} />
            </div>
          </section>

          {request.feeCalculation && (
            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <FeeSnapshot fee={request.feeCalculation} />
            </section>
          )}

          {canRecordWeights && (
            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900">Record collected weights</h2>
              <p className="mt-2 text-sm text-gray-600">
                Available for in-progress/collected assignments. Only unprocessed categories are shown.
                The backend enforces ownership and status.
              </p>

              {recordableItems.length === 0 ? (
                <p className="mt-4 rounded-lg bg-gray-50 p-4 text-sm text-gray-700">
                  All categories on this assignment have already been processed.
                </p>
              ) : (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleRecordWeights();
                  }}
                  className="mt-5 space-y-4"
                >
                  {recordableItems.map((item) => {
                    const categoryId = getCategoryId(item);
                    const draft = weightDrafts[categoryId] ?? emptyWeightDraft();

                    return (
                      <div
                        key={categoryId}
                        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-end"
                      >
                        <div>
                          <label
                            htmlFor={`operator-weight-${requestId}-${categoryId}`}
                            className="mb-1 block text-sm font-medium text-gray-700"
                          >
                            {item.wasteCategory?.name ?? "Unknown category"} — actual collected weight
                          </label>
                          <input
                            id={`operator-weight-${requestId}-${categoryId}`}
                            type="number"
                            min="0.01"
                            step="any"
                            value={draft.actualCollectedWeight}
                            onChange={(event) =>
                              setWeightDraft(categoryId, {
                                actualCollectedWeight: event.target.value,
                              })
                            }
                            disabled={busy}
                            placeholder="0"
                            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`operator-weight-notes-${requestId}-${categoryId}`}
                            className="mb-1 block text-sm font-medium text-gray-700"
                          >
                            Collection notes (optional)
                          </label>
                          <input
                            id={`operator-weight-notes-${requestId}-${categoryId}`}
                            type="text"
                            maxLength={1000}
                            value={draft.collectionNotes}
                            onChange={(event) =>
                              setWeightDraft(categoryId, {
                                collectionNotes: event.target.value,
                              })
                            }
                            disabled={busy}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                          />
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {recordingWeights ? "Recording weights..." : "Record collected weights"}
                  </button>
                </form>
              )}
            </section>
          )}

          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">Collection status update</h2>
            <p className="mt-2 text-sm text-gray-600">
              Status changes follow the backend workflow. You can only move an assigned request
              to in progress, then mark it as collected after pickup.
            </p>

            {action ? (
              <div className="mt-5 flex flex-col items-start gap-3">
                <button
                  type="button"
                  onClick={() => void handleStatusUpdate(action)}
                  disabled={busy}
                  className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {updating ? action.loadingLabel : action.label}
                </button>
              </div>
            ) : (
              <div className="mt-5 rounded-lg bg-gray-50 p-4 text-sm text-gray-700">
                No operator status action is available for this request in its current state.
                {request.collectionStatus === "COLLECTED" && (
                  <span> This request has already been marked as collected.</span>
                )}
                {request.collectionStatus === "COMPLETED" && (
                  <span> This request is completed.</span>
                )}
                {request.collectionStatus === "CANCELLED" && (
                  <span> This request was cancelled.</span>
                )}
                {request.collectionStatus === "PENDING" && (
                  <span> This request has not been assigned yet.</span>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </OperatorShell>
  );
}
