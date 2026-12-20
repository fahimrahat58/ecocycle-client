"use client";

import { useCallback } from "react";
import Link from "next/link";
import CancelRequestButton from "@/components/customer/cancel-request-button";
import DashboardShell from "@/components/customer/dashboard-shell";
import PayNowButton from "@/components/customer/pay-now-button";
import { ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getCustomerRequest, type CollectionRequest } from "@/lib/customer-api";
import { canCancelRequest, canPayRequest, collectionStatusTone, formatAmount, formatCollectionStatus, formatDate, formatPaymentStatus, formatRequestItemLine, paymentStatusTone } from "@/lib/request-display";
import { SectionCard, MiniEmpty } from "@/components/ui/primitives";
import { Icons } from "@/components/ui/icons";

interface RequestDetailsProps { requestId: string; }

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{label}</p>
      <p className="mt-1.5 text-sm text-[var(--foreground)]">{value || "Ã¢â‚¬â€"}</p>
    </div>
  );
}

export default function RequestDetails({ requestId }: RequestDetailsProps) {
  const { call, session, isCustomer } = useCustomerApi();
  const loadRequest = useCallback(async () => getCustomerRequest(call, requestId), [call, requestId]);
  const { state, refetch } = useCustomerResource<CollectionRequest>(`customer-request:${session?.user?.id ?? "anon"}:${requestId}`, loadRequest, isCustomer);
  const request = state.status === "success" ? state.data : null;

  return (
    <DashboardShell
      title="Request details"
      description="Track status, schedule, pricing, and recycling outcome for this pickup request."
      actions={<Link href="/dashboard/requests" className="inline-flex items-center rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">Back to requests</Link>}
    >
      {state.status === "loading" && <LoadingState label="Loading request details..." />}
      {state.status === "error" && <ErrorState message={state.error ?? "Unable to load this request."} onRetry={() => void refetch()} />}

      {state.status === "success" && request && (() => {
        const feeAmount = request.finalAmount ?? request.estimatedAmount;
        const items = request.items ?? [];
        return (
          <div className="space-y-6">
            <div className="eco-card p-6">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={formatCollectionStatus(request.collectionStatus)} tone={collectionStatusTone(request.collectionStatus)} />
                    <StatusBadge label={formatPaymentStatus(request.paymentStatus)} tone={paymentStatusTone(request.paymentStatus)} />
                  </div>
                  <h2 className="mt-4 text-2xl font-bold tracking-tight text-[var(--foreground)]">{items[0]?.wasteCategory?.name ? `${items[0].wasteCategory.name}${items.length > 1 ? ` +${items.length - 1} more` : ""}` : (request.wasteCategory?.name ?? "Collection request")}</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">Request ID: <span className="font-medium text-gray-700">{request.id}</span></p>
                  <p className="mt-1 text-sm text-[var(--muted)]">Created {formatDate(request.createdAt)}</p>
                </div>
                <div className="flex flex-col items-start gap-3 lg:items-end">
                  <div className="rounded-xl bg-[var(--surface-muted)] px-4 py-3 text-left lg:text-right">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{request.finalAmount !== null && request.finalAmount !== undefined ? "Final amount" : "Estimated amount"}</p>
                    <p className="mt-1 text-2xl font-bold text-[var(--foreground)]">{formatAmount(feeAmount)}</p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {canPayRequest(request) && <PayNowButton requestId={request.id} />}
                    {canCancelRequest(request) && <CancelRequestButton requestId={request.id} onCancelled={() => void refetch()} />}
                  </div>
                </div>
              </div>

              {request.collectionStatus === "REJECTED" && request.rejectionReason && (
                <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  <p className="font-semibold">Rejection reason</p>
                  <p className="mt-1">{request.rejectionReason}</p>
                </div>
              )}

            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <SectionCard title="Pickup details" description="Where and when the collection was requested.">
                <div className="grid gap-5 sm:grid-cols-2">
                  <Detail label="Service area" value={request.serviceArea?.name ?? "Ã¢â‚¬â€"} />
                  <Detail label="Preferred schedule" value={`${formatDate(request.preferredPickupDate)}${request.preferredPickupTime ? `, ${request.preferredPickupTime}` : ""}`} />
                  <Detail label="Confirmed schedule" value={request.confirmedPickupDate ? `${formatDate(request.confirmedPickupDate)}${request.confirmedPickupTime ? `, ${request.confirmedPickupTime}` : ""}` : "Not confirmed yet"} />
                  <Detail label="Actual collection time" value={request.actualWasteRecordedAt ? formatDate(request.actualWasteRecordedAt) : "Not recorded"} />
                  <div className="sm:col-span-2"><Detail label="Pickup address" value={request.pickupAddress} /></div>
                  <div className="sm:col-span-2"><Detail label="Waste details" value={request.wasteDetails} /></div>
                  {request.additionalNotes && <div className="sm:col-span-2"><Detail label="Notes" value={request.additionalNotes} /></div>}
                </div>
              </SectionCard>

              <SectionCard title="Payment & totals" description="Fee and collection summary.">
                <div className="grid gap-5 sm:grid-cols-2">
                  <Detail label="Estimated fee" value={formatAmount(request.estimatedAmount)} />
                  <Detail label="Final fee" value={formatAmount(request.finalAmount)} />
                  <Detail label="Payment status" value={formatPaymentStatus(request.paymentStatus)} />
                  <Detail label="Collection status" value={formatCollectionStatus(request.collectionStatus)} />
                </div>
                {canPayRequest(request) && (
                  <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    Payment is due. Use the <span className="font-semibold">Pay now</span> button above to complete secure checkout.
                  </div>
                )}
              </SectionCard>
            </div>

            <SectionCard title="Waste items" description="Categories and quantities included in this request.">
              {items.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
                  <table className="min-w-full divide-y divide-[var(--border)]">
                    <thead className="bg-[var(--surface-muted)]">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Category</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Requested</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Est. price</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Actual collected</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Processing</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)] bg-white">
                      {items.map((item, index) => (
                        <tr key={`${item.wasteCategory?.id ?? "item"}-${index}`}>
                          <td className="px-4 py-3 text-sm font-medium text-[var(--foreground)]">{item.wasteCategory?.name ?? "Category"}</td>
                          <td className="px-4 py-3 text-sm text-gray-700">{formatRequestItemLine(item)}</td>
                          <td className="px-4 py-3 text-sm text-gray-700">{typeof item.estimatedLineTotal === "number" ? formatAmount(item.estimatedLineTotal) : "—"}{typeof item.estimatedPricePerUnit === "number" ? <span className="block text-xs text-[var(--muted)]">{formatAmount(item.estimatedPricePerUnit)} / {item.unit}</span> : null}</td>
                          <td className="px-4 py-3 text-sm text-gray-700">{typeof item.actualCollectedWeight === "number" ? `${item.actualCollectedWeight} ${item.unit}` : "—"}</td>
                          <td className="px-4 py-3 text-sm text-gray-700">{item.processingStatus === "PROCESSED" ? "Processed" : "Not processed"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <MiniEmpty title="No item details" description="This request does not have itemized category details." />}
            </SectionCard>

            <SectionCard title="Recycling result" description="Outcome recorded after collection and processing.">
              {items.some((i) => i.processingStatus === "PROCESSED") ? (
                <div className="space-y-3">
                  {items.filter((i) => i.processingStatus === "PROCESSED").map((item, idx) => (
                    <div key={idx} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                      <p className="font-medium text-[var(--foreground)]">{item.wasteCategory?.name ?? "Category"}</p>
                      <div className="mt-3 grid gap-4 sm:grid-cols-3 text-sm">
                        <div><p className="text-xs uppercase tracking-wide text-[var(--muted)]">Recyclable</p><p className="mt-1 font-medium">{typeof item.recyclableQuantity === "number" ? `${item.recyclableQuantity} ${item.unit}` : "—"}</p></div>
                        <div><p className="text-xs uppercase tracking-wide text-[var(--muted)]">Non-recyclable</p><p className="mt-1 font-medium">{typeof item.nonRecyclableQuantity === "number" ? `${item.nonRecyclableQuantity} ${item.unit}` : "—"}</p></div>
                        <div><p className="text-xs uppercase tracking-wide text-[var(--muted)]">Processed at</p><p className="mt-1 font-medium">{item.processedAt ? formatDate(item.processedAt) : "—"}</p></div>
                      </div>
                      {item.processingNotes && <p className="mt-3 text-sm text-[var(--muted)]">Notes: {item.processingNotes}</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-5 py-8 text-center">
                  <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[var(--primary)] shadow-sm"><Icons.recycle size={18} /></span>
                  <p className="mt-3 text-sm font-medium text-[var(--foreground)]">No recycling result yet</p>
                  <p className="mt-1 text-sm text-[var(--muted)]">Results will appear after the request is collected, paid, and processed.</p>
                </div>
              )}
            </SectionCard>
          </div>
        );
      })()}
    </DashboardShell>
  );
}