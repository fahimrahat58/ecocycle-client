"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, LoadingState } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import {
  listCustomerPayments,
  PAYMENT_STATUSES,
  type CustomerPaymentListData,
  type PaymentStatus,
} from "@/lib/customer-api";
import { formatAmount, formatDate } from "@/lib/request-display";

type StatusFilter = PaymentStatus | "ALL";

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  PENDING: "Pending",
  SUCCEEDED: "Succeeded",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

const PAYMENT_TONES: Record<PaymentStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  SUCCEEDED: "bg-green-50 text-green-700",
  FAILED: "bg-red-50 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-600",
};

export default function CustomerPaymentsPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>("ALL");

  const loadPayments = useCallback(async (): Promise<CustomerPaymentListData> =>
    listCustomerPayments(call, {
      page,
      limit: 10,
      status: status === "ALL" ? undefined : status,
    }), [call, page, status]);

  const { state, refetch } = useCustomerResource<CustomerPaymentListData>(
    `customer-payments:${session?.user?.id ?? "anonymous"}:${page}:${status}`,
    loadPayments,
    isCustomer,
  );
  const data = state.status === "success" ? state.data ?? null : null;

  const handleStatusChange = (value: string) => {
    const next =
      value === "ALL" || PAYMENT_STATUSES.some((option) => option === value)
        ? (value as StatusFilter)
        : "ALL";
    setStatus(next);
    setPage(1);
  };

  return (
    <DashboardShell
      title="Payment history"
      description="Your own payment records, newest first."
    >
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <label
            htmlFor="payment-status-filter"
            className="mb-1 block text-sm font-medium text-gray-700"
          >
            Filter by payment status
          </label>
          <select
            id="payment-status-filter"
            value={status}
            onChange={(event) => handleStatusChange(event.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
          >
            <option value="ALL">All statuses</option>
            {PAYMENT_STATUSES.map((option) => (
              <option key={option} value={option}>
                {PAYMENT_LABELS[option]}
              </option>
            ))}
          </select>
        </div>

        {data && (
          <p className="text-sm text-gray-500">
            {data.pagination.total} payment
            {data.pagination.total === 1 ? "" : "s"} · Page{" "}
            {data.pagination.page} of {data.pagination.totalPages}
          </p>
        )}
      </div>

      {state.status === "error" ? (
        <ErrorState
          message={state.error ?? "Unable to load payment history."}
          onRetry={() => void refetch()}
        />
      ) : state.status === "loading" || !data ? (
        <LoadingState label="Loading payment history..." />
      ) : data.payments.length === 0 ? (
        <EmptyState
          title="No payments yet"
          description="Payments appear here after you check out for a collected request."
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-gray-50 text-left text-gray-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Payment</th>
                    <th className="px-5 py-3 font-semibold">Request</th>
                    <th className="px-5 py-3 font-semibold">Amount</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.payments.map((payment) => (
                    <tr key={payment.id}>
                      <td className="px-5 py-4 font-medium text-gray-900">
                        #{payment.id.slice(-6)}
                      </td>
                      <td className="px-5 py-4">
                        {payment.collectionRequest ? (
                          <Link
                            href={`/dashboard/requests/${payment.collectionRequest.id}`}
                            className="text-green-700 hover:underline"
                          >
                            {payment.collectionRequest.wasteCategoryName ||
                              "View request"}
                          </Link>
                        ) : (
                          <span className="text-gray-500">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-gray-900">
                        {formatAmount(payment.amount)} {payment.currency}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${PAYMENT_TONES[payment.paymentStatus]}`}
                        >
                          {PAYMENT_LABELS[payment.paymentStatus]}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-gray-600">
                        {formatDate(payment.paidAt ?? payment.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {(data.pagination.hasPrevious || data.pagination.hasNext) && (
            <nav
              aria-label="Payment pagination"
              className="mt-6 flex items-center justify-center gap-4"
            >
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={!data.pagination.hasPrevious}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-sm text-gray-600">
                {data.pagination.page} / {data.pagination.totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={!data.pagination.hasNext}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </DashboardShell>
  );
}
