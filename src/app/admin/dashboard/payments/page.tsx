"use client";

import { useCallback, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  getAdminPayment,
  listAdminPayments,
  type AdminPayment,
  type AdminPaymentListData,
  type AdminPaymentStatus,
} from "@/lib/admin-api";
import { collectionStatusTone, formatAmount, formatCollectionStatus, formatDate, formatPaymentStatus, paymentStatusTone } from "@/lib/request-display";

const PAYMENT_STATUSES: AdminPaymentStatus[] = ["PENDING", "SUCCEEDED", "FAILED", "CANCELLED"];

const PAYMENT_STATUS_LABELS: Record<AdminPaymentStatus, string> = {
  PENDING: "Pending",
  SUCCEEDED: "Succeeded",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

const PAYMENT_STATUS_TONES: Record<AdminPaymentStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  SUCCEEDED: "bg-green-50 text-green-700",
  FAILED: "bg-red-50 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-600",
};

const toIsoStart = (value: string) => (value ? new Date(`${value}T00:00:00.000Z`).toISOString() : undefined);
const toIsoEnd = (value: string) => (value ? new Date(`${value}T23:59:59.999Z`).toISOString() : undefined);

export default function AdminPaymentsPage() {
  const { call, session, isAdmin } = useAdminApi();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<AdminPaymentStatus | "all">("all");
  const [currencyInput, setCurrencyInput] = useState("");
  const [currency, setCurrency] = useState("");
  const [createdFromInput, setCreatedFromInput] = useState("");
  const [createdToInput, setCreatedToInput] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminPayment | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const load = useCallback(async (): Promise<AdminPaymentListData> => {
    return listAdminPayments(call, {
      page,
      limit: 10,
      search: search || undefined,
      paymentStatus: paymentStatus === "all" ? undefined : paymentStatus,
      currency: currency || undefined,
      createdFrom: createdFrom ? toIsoStart(createdFrom) : undefined,
      createdTo: createdTo ? toIsoEnd(createdTo) : undefined,
    });
  }, [call, page, search, paymentStatus, currency, createdFrom, createdTo]);

  const { state, refetch } = useCustomerResource<AdminPaymentListData>(
    `admin-payments:${session?.user?.id ?? "anon"}:${page}:${search}:${paymentStatus}:${currency}:${createdFrom}:${createdTo}`,
    load,
    isAdmin,
  );
  const data = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setDetailError("");
    try {
      const next = await getAdminPayment(call, id);
      setDetail(next);
    } catch (err) {
      setDetail(null);
      setDetailError(getApiMessage(err));
    } finally {
      setDetailLoading(false);
    }
  }, [call]);

  const openDetail = (id: string) => {
    setSelectedId(id);
    void loadDetail(id);
  };

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
    setCurrency(currencyInput.trim().toUpperCase());
    setCreatedFrom(createdFromInput);
    setCreatedTo(createdToInput);
  };

  const resetFilters = () => {
    setSearchInput("");
    setSearch("");
    setPaymentStatus("all");
    setCurrencyInput("");
    setCurrency("");
    setCreatedFromInput("");
    setCreatedToInput("");
    setCreatedFrom("");
    setCreatedTo("");
    setPage(1);
  };

  return (
    <AdminShell title="Payment monitoring" description="Read-only payment visibility from real payment records.">
      <div className="mb-4 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
        Read-only monitoring only. No manual &quot;mark as paid&quot; action is available. Stripe session/payment intent IDs and secrets are not exposed.
      </div>

      <form onSubmit={applyFilters} className="mb-6 grid gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm lg:grid-cols-[1.2fr_auto_auto_auto_auto_auto] lg:items-end">
        <div>
          <label htmlFor="pay-search" className="mb-1 block text-sm font-medium text-gray-700">Search</label>
          <input id="pay-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
            placeholder="Payment/request/customer ID or customer name/email" />
        </div>
        <div>
          <label htmlFor="pay-status" className="mb-1 block text-sm font-medium text-gray-700">Payment status</label>
          <select id="pay-status" value={paymentStatus} onChange={(e) => { setPaymentStatus(e.target.value as AdminPaymentStatus | "all"); setPage(1); }}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100">
            <option value="all">All</option>
            {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{PAYMENT_STATUS_LABELS[s]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="pay-currency" className="mb-1 block text-sm font-medium text-gray-700">Currency</label>
          <input id="pay-currency" value={currencyInput} onChange={(e) => setCurrencyInput(e.target.value.toUpperCase())} maxLength={3}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm uppercase text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" placeholder="USD" />
        </div>
        <div>
          <label htmlFor="pay-from" className="mb-1 block text-sm font-medium text-gray-700">From</label>
          <input id="pay-from" type="date" value={createdFromInput} onChange={(e) => setCreatedFromInput(e.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
        </div>
        <div>
          <label htmlFor="pay-to" className="mb-1 block text-sm font-medium text-gray-700">To</label>
          <input id="pay-to" type="date" value={createdToInput} onChange={(e) => setCreatedToInput(e.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" />
        </div>
        <div className="flex gap-2">
          <button type="submit" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">Apply</button>
          <button type="button" onClick={resetFilters} className="rounded-lg px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100">Reset</button>
        </div>
      </form>

      {data && !loading && !error && <p className="mb-4 text-sm text-gray-500">{data.pagination.total} payment{data.pagination.total === 1 ? "" : "s"} • Page {data.pagination.page} of {data.pagination.totalPages}</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div>
          {error ? (
            <ErrorState message={error} onRetry={() => void refetch()} />
          ) : loading ? (
            <div role="status" className="space-y-4"><LoadingState label="Loading payments..." /><LoadingState label="Loading payments..." /></div>
          ) : !data || data.payments.length === 0 ? (
            <EmptyState title="No payments found" description="Try adjusting search or filters." />
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50 text-left text-gray-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Payment</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Request</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status / Dates</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.payments.map((p) => (
                      <tr key={p.id} className={selectedId === p.id ? "bg-green-50/50" : ""}>
                        <td className="px-4 py-3 align-top">
                          <button type="button" onClick={() => openDetail(p.id)} className="text-left">
                            <p className="font-mono text-xs text-gray-600">{p.id}</p>
                            <p className="mt-1 text-xs text-gray-500">Created {formatDate(p.createdAt)}</p>
                          </button>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p className="font-medium text-gray-900">{p.customer?.name ?? "Unknown"}</p>
                          <p className="text-xs text-gray-500">{p.customer?.email ?? "—"}</p>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p className="font-mono text-xs text-gray-600">{p.collectionRequest?.id ?? "—"}</p>
                          <p className="mt-1 text-xs text-gray-500">{p.collectionRequest?.pickupAddress ?? "No request summary"}</p>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p className="font-medium text-gray-900">{formatAmount(p.amount)} {p.currency}</p>
                          {p.collectionRequest?.finalAmount !== null && p.collectionRequest?.finalAmount !== undefined && (
                            <p className="mt-1 text-xs text-gray-500">Request final: {formatAmount(p.collectionRequest.finalAmount)}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-col gap-2">
                            <StatusBadge label={PAYMENT_STATUS_LABELS[p.paymentStatus]} tone={PAYMENT_STATUS_TONES[p.paymentStatus]} />
                            <p className="text-xs text-gray-500">Paid: {p.paidAt ? formatDate(p.paidAt) : "—"}</p>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(data.pagination.hasPrevious || data.pagination.hasNext) && (
                <nav aria-label="Payment pagination" className="mt-6 flex items-center justify-center gap-4">
                  <button type="button" onClick={() => setPage((c) => Math.max(1, c - 1))} disabled={!data.pagination.hasPrevious}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
                  <span className="text-sm text-gray-600">{data.pagination.page} / {data.pagination.totalPages}</span>
                  <button type="button" onClick={() => setPage((c) => c + 1)} disabled={!data.pagination.hasNext}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50">Next</button>
                </nav>
              )}
            </>
          )}
        </div>

        <aside className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900">Payment details</h2>
            {selectedId && <button type="button" onClick={() => void loadDetail(selectedId)} className="text-sm font-semibold text-green-700 hover:text-green-800">Refresh</button>}
          </div>
          {!selectedId ? (
            <p className="mt-4 text-sm text-gray-500">Select a payment to view safe transaction details.</p>
          ) : detailLoading ? (
            <div className="mt-4"><LoadingState label="Loading payment details..." /></div>
          ) : detailError ? (
            <div className="mt-4"><ErrorState message={detailError} onRetry={() => void loadDetail(selectedId)} /></div>
          ) : detail ? (
            <div className="mt-4 space-y-4 text-sm text-gray-700">
              <p><span className="font-medium text-gray-900">Payment ID:</span> <span className="font-mono text-xs">{detail.id}</span></p>
              <p><span className="font-medium text-gray-900">Customer:</span> {detail.customer?.name ?? "Unknown"} {detail.customer?.email ? `(${detail.customer.email})` : ""}</p>
              <p><span className="font-medium text-gray-900">Amount:</span> {formatAmount(detail.amount)} {detail.currency}</p>
              <p><span className="font-medium text-gray-900">Payment status:</span> {PAYMENT_STATUS_LABELS[detail.paymentStatus]}</p>
              <p><span className="font-medium text-gray-900">Paid at:</span> {detail.paidAt ? formatDate(detail.paidAt) : "—"}</p>
              <p><span className="font-medium text-gray-900">Created:</span> {formatDate(detail.createdAt)}</p>
              <p><span className="font-medium text-gray-900">Updated:</span> {formatDate(detail.updatedAt)}</p>
              <div className="rounded-xl bg-gray-50 p-4">
                <p className="font-medium text-gray-900">Collection request (safe summary)</p>
                {detail.collectionRequest ? (
                  <div className="mt-2 space-y-2">
                    <p><span className="font-medium text-gray-900">Request ID:</span> <span className="font-mono text-xs">{detail.collectionRequest.id}</span></p>
                    <p><span className="font-medium text-gray-900">Pickup:</span> {detail.collectionRequest.pickupAddress ?? "—"}</p>
                    <p><span className="font-medium text-gray-900">Preferred date:</span> {detail.collectionRequest.preferredPickupDate ? formatDate(detail.collectionRequest.preferredPickupDate) : "—"}</p>
                    <p><span className="font-medium text-gray-900">Final amount:</span> {formatAmount(detail.collectionRequest.finalAmount)}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {detail.collectionRequest.collectionStatus && <StatusBadge label={formatCollectionStatus(detail.collectionRequest.collectionStatus)} tone={collectionStatusTone(detail.collectionRequest.collectionStatus)} />}
                      {detail.collectionRequest.paymentStatus && <StatusBadge label={`Payment: ${formatPaymentStatus(detail.collectionRequest.paymentStatus)}`} tone={paymentStatusTone(detail.collectionRequest.paymentStatus)} />}
                    </div>
                  </div>
                ) : <p className="mt-2 text-gray-500">No collection request summary available.</p>}
              </div>
              <p className="text-xs text-gray-500">Sensitive Stripe identifiers/secrets are not shown.</p>
            </div>
          ) : null}
        </aside>
      </div>
    </AdminShell>
  );
}
