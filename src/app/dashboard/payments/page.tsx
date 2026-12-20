"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, LoadingState } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { listCustomerPayments, PAYMENT_STATUSES, type CustomerPaymentListData, type PaymentStatus } from "@/lib/customer-api";
import { formatAmount, formatDate } from "@/lib/request-display";
import { TableWrap, Th, Td } from "@/components/ui/primitives";

type StatusFilter = PaymentStatus | "ALL";

const paymentLabel = (s: PaymentStatus) => ({ PENDING: "Pending", SUCCEEDED: "Succeeded", FAILED: "Failed", CANCELLED: "Cancelled" }[s]);
const paymentTone = (s: PaymentStatus) => ({ PENDING: "bg-amber-50 text-amber-700", SUCCEEDED: "bg-emerald-50 text-emerald-700", FAILED: "bg-red-50 text-red-700", CANCELLED: "bg-gray-100 text-gray-600" }[s]);

export default function CustomerPaymentsPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>("ALL");

  const loadPayments = useCallback(async (): Promise<CustomerPaymentListData> =>
    listCustomerPayments(call, { page, limit: 10, status: status === "ALL" ? undefined : status }), [call, page, status]);

  const { state, refetch } = useCustomerResource<CustomerPaymentListData>(
    `customer-payments:${session?.user?.id ?? "anonymous"}:${page}:${status}`, loadPayments, isCustomer,
  );
  const data = state.status === "success" ? state.data : null;

  return (
    <DashboardShell title="Payments" description="Your payment history for collection requests.">
      <div className="eco-card mb-5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <label htmlFor="payment-status-filter" className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Filter by status</label>
            <select id="payment-status-filter" value={status} onChange={(e) => { const v = e.target.value; setStatus(v === "ALL" || PAYMENT_STATUSES.includes(v as PaymentStatus) ? (v as StatusFilter) : "ALL"); setPage(1); }}
              className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] sm:w-64">
              <option value="ALL">All statuses</option>
              {PAYMENT_STATUSES.map((o) => <option key={o} value={o}>{paymentLabel(o)}</option>)}
            </select>
          </div>
          {data && <p className="text-sm text-[var(--muted)]">{data.pagination.total} payment{data.pagination.total === 1 ? "" : "s"}</p>}
        </div>
      </div>

      {state.status === "loading" && <LoadingState label="Loading payment history..." />}
      {state.status === "error" && <ErrorState message={state.error ?? "Something went wrong."} onRetry={() => void refetch()} />}
      {state.status === "success" && (!data || data.payments.length === 0) && (
        <EmptyState title="No payments yet" description="Payments appear here after you complete checkout for a collected request." action={<Link href="/dashboard/requests" className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">View requests</Link>} />
      )}

      {state.status === "success" && data && data.payments.length > 0 && (
        <>
          <TableWrap>
            <table className="min-w-full divide-y divide-[var(--border)]">
              <thead className="bg-[var(--surface-muted)]">
                <tr><Th>Payment</Th><Th>Request</Th><Th>Amount</Th><Th>Status</Th><Th>Date</Th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] bg-white">
                {data.payments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-[#fafdfb]">
                    <Td><p className="font-medium text-[var(--foreground)]">#{payment.id.slice(-8).toUpperCase()}</p></Td>
                    <Td>{payment.collectionRequest ? <Link href={`/dashboard/requests/${payment.collectionRequest.id}`} className="font-medium text-[var(--primary)] hover:underline">{payment.collectionRequest.wasteCategoryName || "View request"}</Link> : <span className="text-[var(--muted)]">—</span>}</Td>
                    <Td className="whitespace-nowrap font-medium text-[var(--foreground)]">{formatAmount(payment.amount)} <span className="text-xs font-normal text-[var(--muted)]">{payment.currency}</span></Td>
                    <Td><span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ring-black/5 ${paymentTone(payment.paymentStatus)}`}>{paymentLabel(payment.paymentStatus)}</span></Td>
                    <Td className="whitespace-nowrap">{formatDate(payment.paidAt ?? payment.createdAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
          {data.pagination.totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between gap-4">
              <p className="text-sm text-[var(--muted)]">Page {data.pagination.page} of {data.pagination.totalPages}</p>
              <div className="flex gap-2">
                <button type="button" disabled={!data.pagination.hasPrevious} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-50">Previous</button>
                <button type="button" disabled={!data.pagination.hasNext} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-50">Next</button>
              </div>
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}