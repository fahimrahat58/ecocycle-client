"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, StatusBadge } from "@/components/customer/feedback";
import { useToast } from "@/components/ui/toast";
import { VerificationSkeleton } from "@/components/ui/skeletons";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { refreshCustomerResourcesByPrefix } from "@/hooks/use-customer-resource";
import {
  confirmCustomerCheckout,
  getCustomerRequest,
  type CollectionRequest,
} from "@/lib/customer-api";
import { getApiMessage } from "@/lib/api";
import {
  CHECKOUT_UNCHECKED,
  clearLastCheckoutRequest,
  readLastCheckoutSessionId,
  rememberCheckoutRequest,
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

const getVerificationState = (request: CollectionRequest): VerificationState => {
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

const isFinalPaymentState = (request: CollectionRequest): boolean =>
  request.paymentStatus === "PAID" ||
  request.paymentStatus === "FAILED" ||
  request.paymentStatus === "CANCELLED";

export default function PaymentSuccessPage() {
  const { call, isCustomer } = useCustomerApi();
  const toast = useToast();
  const searchParams = useSearchParams();
  const checkoutReference = useLastCheckoutRequestId();
  const checkingReference = checkoutReference === CHECKOUT_UNCHECKED;

  const sessionIdFromQuery = (searchParams.get("session_id") ?? "").trim();
  const requestIdFromQuery = (searchParams.get("requestId") ?? "").trim();
  const storedRequestId = checkingReference ? null : checkoutReference;
  const requestId = requestIdFromQuery || storedRequestId || null;
  const sessionId = sessionIdFromQuery || readLastCheckoutSessionId() || "";

  const [request, setRequest] = useState<CollectionRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isPolling, setIsPolling] = useState(false);
  const successToastShownRef = useRef(false);

  const canRun = isCustomer && Boolean(requestId);

  const loadRequest = useCallback(async (): Promise<CollectionRequest | null> => {
    if (!requestId) return null;
    return getCustomerRequest(call, requestId);
  }, [call, requestId]);

  const confirmIfPossible = useCallback(async () => {
    // The session_id is used only as a lookup key. The backend retrieves the
    // session from Stripe and verifies payment before updating any record.
    if (!requestId || !sessionId) return;
    try {
      await confirmCustomerCheckout(call, requestId, sessionId);
    } catch {
      // Confirmation is best-effort here; webhook/polling may still reconcile.
      // We don't surface this as a hard error unless we also can't read status.
    }
  }, [call, requestId, sessionId]);

  useEffect(() => {
    if (!canRun || !requestId) {
      return;
    }

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 12; // ~36s total while webhook/Stripe confirmation settles
    const delayMs = 3000;

    const run = async () => {
      setLoading(true);
      setError("");
      setIsPolling(true);

      // Persist references for refreshes/navigation (session_id is used only as a lookup key).
      rememberCheckoutRequest(requestId, sessionId || undefined);

      // First ask backend to confirm against Stripe (server-side verification).
      await confirmIfPossible();
      if (cancelled) return;

      while (!cancelled && attempts < maxAttempts) {
        attempts += 1;
        try {
          const next = await loadRequest();
          if (cancelled) return;
          if (next) {
            setRequest(next);
            setLoading(false);

            if (next.paymentStatus === "PAID") {
              clearLastCheckoutRequest();
              refreshCustomerResourcesByPrefix("customer-requests:");
              refreshCustomerResourcesByPrefix("customer-request:");
              refreshCustomerResourcesByPrefix("customer-recent:");
              refreshCustomerResourcesByPrefix("customer-analytics:");
              refreshCustomerResourcesByPrefix("customer-payments:");
              refreshCustomerResourcesByPrefix("admin-requests:");
              refreshCustomerResourcesByPrefix("admin-analytics:");
              refreshCustomerResourcesByPrefix("admin-payments:");
              if (!successToastShownRef.current) {
                successToastShownRef.current = true;
                toast.success("Payment confirmed", "Your payment was verified successfully.");
              }
              setIsPolling(false);
              return;
            }

            if (isFinalPaymentState(next)) {
              setIsPolling(false);
              return;
            }
          }
        } catch (caught) {
          if (cancelled) return;
          // On transient read errors, keep trying until attempts exhausted.
          setError(getApiMessage(caught, "Unable to verify payment status right now."));
          setLoading(false);
        }

        if (attempts < maxAttempts && !cancelled) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }

      if (!cancelled) {
        setIsPolling(false);
        setLoading(false);
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [canRun, confirmIfPossible, loadRequest, requestId, sessionId, toast]);

  const verification = request ? getVerificationState(request) : null;

  const verificationMessage = useMemo(() => {
    if (!request) return "Verifying payment status...";
    if (verification === "PAID") return "Payment confirmed by EcoCycle.";
    if (verification === "PENDING") {
      return isPolling
        ? "Payment is being verified. This can take a few moments while Stripe confirms the transaction."
        : "Payment is still processing. Please check again shortly.";
    }
    if (verification === "NOT_SUCCESSFUL") {
      return "EcoCycle has not recorded a successful payment for this request.";
    }
    return "Payment is not yet confirmed. The Stripe redirect alone is not treated as proof of payment.";
  }, [isPolling, request, verification]);

  const handleRefresh = async () => {
    if (!requestId) return;
    setError("");
    setLoading(true);
    try {
      await confirmIfPossible();
      const next = await loadRequest();
      if (next) {
        setRequest(next);
        if (next.paymentStatus === "PAID") {
          clearLastCheckoutRequest();
          refreshCustomerResourcesByPrefix("customer-requests:");
          refreshCustomerResourcesByPrefix("customer-request:");
          refreshCustomerResourcesByPrefix("customer-recent:");
          refreshCustomerResourcesByPrefix("customer-analytics:");
          refreshCustomerResourcesByPrefix("customer-payments:");
          refreshCustomerResourcesByPrefix("admin-requests:");
          refreshCustomerResourcesByPrefix("admin-analytics:");
          refreshCustomerResourcesByPrefix("admin-payments:");
          if (!successToastShownRef.current) {
            successToastShownRef.current = true;
            toast.success("Payment confirmed", "Your payment was verified successfully.");
          }
        }
      }
    } catch (caught) {
      setError(getApiMessage(caught, "Unable to verify payment status."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardShell
      title="Payment verification"
      description="Payment status is verified against EcoCycle records and Stripe, not browser redirects."
    >
      {checkingReference || (requestId && loading && !request) ? (
        <VerificationSkeleton label="Verifying payment status" />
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
      ) : error && !request ? (
        <ErrorState message={error} onRetry={() => void handleRefresh()} />
      ) : !request ? (
        <VerificationSkeleton label="Verifying payment status" />
      ) : (
        <div className="space-y-6">
          <section
            role="status"
            aria-live="polite"
            className={`rounded-2xl border p-6 ${
              verification === "PAID"
                ? "border-green-200 bg-green-50 text-green-800"
                : verification === "NOT_SUCCESSFUL"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            <div className="flex items-start gap-3">
              {(loading || isPolling) && verification !== "PAID" && verification !== "NOT_SUCCESSFUL" && (
                <span aria-hidden="true" className="mt-0.5 h-5 w-5 animate-spin rounded-full border-2 border-amber-300 border-t-amber-700" />
              )}
              <div>
                <p className="text-lg font-bold">{verificationMessage}</p>
                <p className="mt-2 text-sm">
                  Request <span className="font-mono break-all">{request.id}</span> was last updated{" "}
                  {formatDate(request.updatedAt)}.
                </p>
                {verification === "PENDING" && (
                  <p className="mt-2 text-sm">
                    You can stay on this page while we verify. If it takes longer than usual, use Refresh status.
                  </p>
                )}
                {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
              </div>
            </div>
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
                <dd className="mt-1 font-medium text-gray-800">{formatAmount(request.finalAmount)}</dd>
              </div>

              <div>
                <dt className="text-sm text-gray-500">Collection status</dt>
                <dd className="mt-1 font-medium text-gray-800">
                  {formatCollectionStatus(request.collectionStatus)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={loading}
                className="rounded-lg border border-[var(--border)] bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Checking..." : "Refresh status"}
              </button>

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
