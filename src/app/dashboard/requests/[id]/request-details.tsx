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
                  {request.items && request.items.length > 1 ? (
                    <span className="text-gray-500"> (+{request.items.length - 1} more)</span>
                  ) : null}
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

            {request.items && request.items.length > 0 && (
              <div className="mt-6 border-t pt-6">
                <p className="text-sm font-medium text-gray-900">Requested categories & processing</p>
                <div className="mt-3 overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-gray-500">
                        <th className="py-2 pr-3">Category</th>
                        <th className="py-2 pr-3">Requested</th>
                        <th className="py-2 pr-3">Actual collected</th>
                        <th className="py-2 pr-3">Recyclable</th>
                        <th className="py-2 pr-3">Non-recyclable</th>
                        <th className="py-2 pr-3">Processing</th>
                      </tr>
                    </thead>
                    <tbody>
                      {request.items.map((item, idx) => (
                        <tr key={`${item.wasteCategory?.id ?? "cat"}-${idx}`} className="border-b last:border-0">
                          <td className="py-2 pr-3 text-gray-800">{item.wasteCategory?.name ?? "Category"}</td>
                          <td className="py-2 pr-3 text-gray-700">{item.quantity} {item.unit}</td>
                          <td className="py-2 pr-3 text-gray-700">{item.actualCollectedWeight ?? "—"} {item.actualCollectedWeight !== null ? item.unit : ""}</td>
                          <td className="py-2 pr-3 text-gray-700">{item.recyclableQuantity ?? "—"}</td>
                          <td className="py-2 pr-3 text-gray-700">{item.nonRecyclableQuantity ?? "—"}</td>
                          <td className="py-2 pr-3 text-gray-700">
                            {item.processingStatus === "PROCESSED" ? "Processed" : "Not processed"}
                            {item.recyclingCenterName ? <span className="text-gray-500"> ({item.recyclingCenterName})</span> : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {request.items.some((i) => i.processingNotes) && (
                  <div className="mt-3 text-sm text-gray-600">
                    {request.items.filter((i) => i.processingNotes).map((i, idx) => (
                      <p key={idx}><span className="font-medium">{i.wasteCategory?.name ?? "Category"}:</span> {i.processingNotes}</p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {request.feeCalculation && (
              <div className="mt-6 border-t pt-6">
                <p className="text-sm font-medium text-gray-900">Fee calculation (backend)</p>
                <p className="mt-1 text-sm text-gray-600">Total: {formatAmount(request.feeCalculation.totalAmount)} {request.feeCalculation.currency} (based on actual collected weight)</p>
                <div className="mt-3 overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-gray-500">
                        <th className="py-2 pr-3">Category</th>
                        <th className="py-2 pr-3">Actual weight</th>
                        <th className="py-2 pr-3">Price/unit</th>
                        <th className="py-2 pr-3">Line total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {request.feeCalculation.lineItems.map((li, idx) => (
                        <tr key={`${li.wasteCategoryId}-${idx}`} className="border-b last:border-0">
                          <td className="py-2 pr-3 text-gray-800">{li.categoryName}</td>
                          <td className="py-2 pr-3 text-gray-700">{li.actualCollectedWeight} {li.unit}</td>
                          <td className="py-2 pr-3 text-gray-700">{formatAmount(li.pricePerUnit)}</td>
                          <td className="py-2 pr-3 text-gray-700">{formatAmount(li.lineTotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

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
