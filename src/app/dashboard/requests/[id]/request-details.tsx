"use client";

import { useCallback } from "react";
import Link from "next/link";
import CancelRequestButton from "@/components/customer/cancel-request-button";
import DashboardShell from "@/components/customer/dashboard-shell";
import PayNowButton from "@/components/customer/pay-now-button";
import { ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import {
  getCustomerRequest,
  type CollectionRequest,
} from "@/lib/customer-api";
import {
  canCancelRequest,
  canPayRequest,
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

export default function RequestDetails({ requestId }: RequestDetailsProps) {
  const { call, session, isCustomer } = useCustomerApi();

  const loadRequest = useCallback(
    async () => getCustomerRequest(call, requestId),
    [call, requestId],
  );
  const { state, refetch } = useCustomerResource<CollectionRequest>(
    `customer-request:${session?.user?.id ?? "anonymous"}:${requestId}`,
    loadRequest,
    isCustomer,
  );
  const request = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  return (
    <DashboardShell
      title="Request details"
      description="View the latest collection and payment information for this request."
      actions={
        <Link
          href="/dashboard/requests"
          className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
        >
          Back to requests
        </Link>
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : loading || !request ? (
        <LoadingState label="Loading request details..." />
      ) : (
        <div className="space-y-6">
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
                <dt className="text-sm text-gray-500">Waste category</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {request.wasteCategory?.name ?? "Category unavailable"}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Service area</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {request.serviceArea?.name ?? "Not specified"}
                  {request.serviceArea?.description ? (
                    <span className="text-gray-500"> ({request.serviceArea.description})</span>
                  ) : null}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Collection address</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {request.pickupAddress}
                </dd>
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
              <p className="mt-1 whitespace-pre-wrap text-gray-800">
                {request.wasteDetails}
              </p>
            </div>

            {request.additionalNotes && (
              <div className="mt-4">
                <p className="text-sm text-gray-500">Additional notes</p>
                <p className="mt-1 whitespace-pre-wrap text-gray-800">
                  {request.additionalNotes}
                </p>
              </div>
            )}

            {request.paymentStatus === undefined && (
              <p className="mt-6 rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                Payment status is not available from the current API. A Stripe
                redirect is not used as payment confirmation.
              </p>
            )}
          </section>

          {(canPayRequest(request) || canCancelRequest(request)) && (
            <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              {canPayRequest(request) && (
                <PayNowButton requestId={request.id} label="Pay final amount" />
              )}

              {canCancelRequest(request) && (
                <CancelRequestButton
                  requestId={request.id}
                  onCancelled={() => void refetch()}
                />
              )}
            </section>
          )}
        </div>
      )}
    </DashboardShell>
  );
}
