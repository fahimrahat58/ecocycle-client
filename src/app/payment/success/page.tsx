"use client";

import { useCallback } from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getCustomerRequest, type CollectionRequest } from "@/lib/customer-api";
import {
  CHECKOUT_UNCHECKED,
  useLastCheckoutRequestId,
} from "@/lib/payment";
import {
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
  formatDate,
  formatPaymentStatus,
  paymentStatusTone,
} from "@/lib/request-display";

type VerificationState = "PAID" | "PENDING" | "NOT_CONFIRMED" | "NOT_SUCCESSFUL";

const getVerificationState = (
  request: CollectionRequest,
): VerificationState => {
  switch (request.paymentStatus) {
    case "PAID":
      return "PAID";
    case "PENDING":
      return "PENDING";
    case "FAILED":
    case "CANCELLED":
      return "NOT_SUCCESSFUL";
    default:
      return "NOT_CONFIRMED";
  }
};

export default function PaymentSuccessPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const checkoutReference = useLastCheckoutRequestId();
  const checkingReference = checkoutReference === CHECKOUT_UNCHECKED;
  const requestId = checkingReference ? null : checkoutReference;

  const loadRequest = useCallback(
    async () => getCustomerRequest(call, requestId ?? ""),
    [call, requestId],
  );
  const { state, refetch } = useCustomerResource<CollectionRequest>(
    `payment-verification:${session?.user?.id ?? "anonymous"}:${requestId ?? "none"}`,
    loadRequest,
    isCustomer && Boolean(requestId),
  );
  const request = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const verification = request ? getVerificationState(request) : null;

  const verificationMessage =
    verification === "PAID"
      ? "Payment confirmed by EcoCycle."
      : verification === "PENDING"
        ? "Payment is still processing. Please check again shortly."
        : verification === "NOT_SUCCESSFUL"
          ? "EcoCycle has not recorded a successful payment for this request."
          : "Payment is not yet confirmed. The Stripe redirect alone is not treated as proof of payment.";

  return (
    <DashboardShell
      title="Checkout return"
      description="Payment status is verified against EcoCycle records, not browser redirects."
    >
      {checkingReference || (requestId && loading) ? (
        <LoadingState label="Verifying payment status..." />
      ) : !requestId ? (
        <EmptyState
          title="No checkout reference found"
          description="We could not identify which request to verify. Open the request from My requests to see its authoritative status."
          action={
            <Link
              href="/dashboard/requests"
              className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
            >
              Go to My requests
            </Link>
          }
        />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : !request ? (
        <LoadingState label="Verifying payment status..." />
      ) : (
        <div className="space-y-6">
          <section
            role="status"
            className={`rounded-2xl border p-6 ${
              verification === "PAID"
                ? "border-green-200 bg-green-50 text-green-800"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            <p className="text-lg font-bold">{verificationMessage}</p>
            <p className="mt-2 text-sm">
              Request{" "}
              <span className="font-mono break-all">{request.id}</span> was
              last updated {formatDate(request.updatedAt)}.
            </p>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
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

            <dl className="mt-6 grid gap-6 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-gray-500">Final amount</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {formatAmount(request.finalAmount)}
                </dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Collection status</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {formatCollectionStatus(request.collectionStatus)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={`/dashboard/requests/${request.id}`}
                className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
              >
                View request details
              </Link>

              <Link
                href="/dashboard/requests"
                className="rounded-lg border border-[var(--border)] bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
              >
                My requests
              </Link>
            </div>
          </section>
        </div>
      )}
    </DashboardShell>
  );
}
