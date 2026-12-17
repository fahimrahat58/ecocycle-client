"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import OperatorShell from "@/components/operator/operator-shell";
import { ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  getOperatorAssignment,
  updateOperatorAssignmentStatus,
  type OperatorAssignment,
  type OperatorUpdatableStatus,
} from "@/lib/operator-api";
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

type ActionConfig = {
  label: string;
  loadingLabel: string;
  nextStatus: OperatorUpdatableStatus;
  confirmMessage?: string;
};

function getActionConfig(status: OperatorAssignment["collectionStatus"]): ActionConfig | null {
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
}

export default function OperatorRequestDetails({ requestId }: RequestDetailsProps) {
  const { call, session, isOperator } = useOperatorApi();
  const [updating, setUpdating] = useState(false);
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

  const handleStatusUpdate = async (action: ActionConfig) => {
    if (updating) {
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
                </dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Collection address</dt>
                <dd className="mt-1 font-medium text-gray-800">{request.pickupAddress}</dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Quantity</dt>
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
                  disabled={updating}
                  className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {updating ? action.loadingLabel : action.label}
                </button>

                {actionError && (
                  <p role="alert" className="text-sm text-red-600">
                    {actionError}
                  </p>
                )}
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

            {!action && actionError && (
              <p role="alert" className="mt-3 text-sm text-red-600">
                {actionError}
              </p>
            )}
          </section>
        </div>
      )}
    </OperatorShell>
  );
}
