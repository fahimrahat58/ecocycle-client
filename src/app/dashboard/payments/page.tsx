"use client";

import { useCallback, useState, type ReactNode } from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, LoadingState } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { listCustomerPayments, PAYMENT_STATUSES, type CustomerPayment, type CustomerPaymentListData, type PaymentStatus } from "@/lib/customer-api";
import { formatAmount, formatDate } from "@/lib/request-display";
import { TableWrap, Th, Td } from "@/components/ui/primitives";

type StatusFilter = PaymentStatus | "ALL";

const paymentLabel = (s: PaymentStatus) => ({
  PENDING: "Pending",
  PROCESSING: "Processing",
  SUCCEEDED: "Succeeded",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
}[s]);
const paymentTone = (s: PaymentStatus) => ({
  PENDING: "bg-amber-50 text-amber-700",
  PROCESSING: "bg-sky-50 text-sky-700",
  SUCCEEDED: "bg-emerald-50 text-emerald-700",
  FAILED: "bg-red-50 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-600",
  REFUNDED: "bg-rose-50 text-rose-700",
}[s]);

const DetailField = ({ label, value }: { label: string; value: ReactNode }) => (
  <div>
    <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{label}</dt>
    <dd className="mt-1 text-sm text-[var(--foreground)]">{value}</dd>
  </div>
);

const PaymentDetails = ({ payment }: { payment: CustomerPayment }) => (
  <dl className="grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 sm:grid-cols-2 lg:grid-cols-3">
    <DetailField label="Transaction ID" value={<span className="font-mono">{payment.transactionId}</span>} />
    <DetailField
      label="Request number"
      value={payment.collectionRequest ? (
        <Link href={`/dashboard/requests/${payment.collectionRequest.id}`} className="font-medium text-[var(--primary)] hover:underline">
          {payment.collectionRequest.requestNumber ?? `#${payment.collectionRequest.id.slice(-8).toUpperCase()}`}
        </Link>
      ) : "—"}
    />
    <DetailField label="Payment method" value={payment.paymentMethod} />
    <DetailField label="Amount" value={`${formatAmount(payment.amount)} ${payment.currency}`} />
    <DetailField label="Payment date" value={formatDate(payment.paidAt ?? payment.createdAt)} />
    <DetailField
      label="Status"
      value={payment.refundReason === "CHARGEBACK" ? "Refunded (chargeback)" : payment.refundReason === "REFUND" ? "Refunded" : paymentLabel(payment.paymentStatus)}
    />
    {payment.refundedAt && <DetailField label="Refund date" value={formatDate(payment.refundedAt)} />}
    {payment.collectionRequest?.pickupAddress && <DetailField label="Pickup address" value={payment.collectionRequest.pickupAddress} />}
  </dl>
);

export default function CustomerPaymentsPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);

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
            <select id="payment-status-filter" value={status} onChange={(e) => { const v = e.target.value; setStatus(v === "ALL" || PAYMENT_STATUSES.includes(v as PaymentStatus) ? (v as StatusFilter) : "ALL"); setPage(1); setExpandedId(null); }}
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
                <tr><Th>Transaction ID</Th><Th>Request</Th><Th>Method</Th><Th>Amount</Th><Th>Status</Th><Th>Date</Th><Th>Details</Th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] bg-white">
                {data.payments.flatMap((payment) => {
                  const rows = [
                    <tr key={payment.id} className="hover:bg-[#fafdfb]">
                      <Td><p className="font-mono text-sm font-medium text-[var(--foreground)]">{payment.transactionId}</p></Td>
                      <Td>{payment.collectionRequest ? (
                        <Link href={`/dashboard/requests/${payment.collectionRequest.id}`} className="font-medium text-[var(--primary)] hover:underline">
                          {payment.collectionRequest.requestNumber ?? (payment.collectionRequest.wasteCategoryName || "View request")}
                        </Link>
                      ) : <span className="text-[var(--muted)]">—</span>}</Td>
                      <Td className="whitespace-nowrap">{payment.paymentMethod}</Td>
                      <Td className="whitespace-nowrap font-medium text-[var(--foreground)]">{formatAmount(payment.amount)} <span className="text-xs font-normal text-[var(--muted)]">{payment.currency}</span></Td>
                      <Td><span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ring-black/5 ${paymentTone(payment.paymentStatus)}`}>{paymentLabel(payment.paymentStatus)}</span></Td>
                      <Td className="whitespace-nowrap">{formatDate(payment.paidAt ?? payment.createdAt)}</Td>
                      <Td>
                        <button type="button" aria-expanded={expandedId === payment.id} onClick={() => setExpandedId((current) => current === payment.id ? null : payment.id)}
                          className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--surface-muted)]">
                          {expandedId === payment.id ? "Hide Details" : "View Details"}
                        </button>
                      </Td>
                    </tr>,
                  ];
                  if (expandedId === payment.id) {
                    rows.push(
                      <tr key={`${payment.id}-details`}>
                        <Td colSpan={7} className="bg-[#fafdfb]"><PaymentDetails payment={payment} /></Td>
                      </tr>,
                    );
                  }
                  return rows;
                })}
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
