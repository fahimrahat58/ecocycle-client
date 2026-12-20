"use client";

import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import {
  CHECKOUT_UNCHECKED,
  useLastCheckoutRequestId,
} from "@/lib/payment";

export default function PaymentCancelPage() {
  const checkoutReference = useLastCheckoutRequestId();
  const requestId =
    checkoutReference === CHECKOUT_UNCHECKED ? null : checkoutReference;

  return (
    <DashboardShell
      title="Checkout cancelled"
      description="You returned from Stripe Checkout before completing this payment."
    >
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-800">
        <p className="text-lg font-bold">Checkout was cancelled.</p>
        <p className="mt-2 text-sm">
          No payment confirmation is inferred from this redirect. Open the
          request to see its authoritative collection and payment status.
        </p>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        {requestId && (
          <Link
            href={`/dashboard/requests/${requestId}`}
            className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
          >
            Return to request
          </Link>
        )}

        <Link
          href="/dashboard/requests"
          className="rounded-lg border border-[var(--border)] bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
        >
          My requests
        </Link>
      </div>
    </DashboardShell>
  );
}
