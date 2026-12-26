"use client";

import { useCallback, useState } from "react";
import { PaginationBar } from "@/components/ui/pagination-bar";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, FieldError, StatusBadge } from "@/components/customer/feedback";
import { InlineDetailSkeleton, TableSkeleton } from "@/components/ui/skeletons";
import { useToast } from "@/components/ui/toast";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  getAdminPayment,
  listAdminPayments,
  type AdminPayment,
  type AdminPaymentListData,
  type AdminPaymentSort,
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
  SUCCEEDED: "bg-[#e7f3ec] text-[#1f7a55]",
  FAILED: "bg-red-50 text-red-700",
  CANCELLED: "bg-gray-100 text-[var(--muted)]",
};

const SORT_OPTIONS: { value: AdminPaymentSort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "amount_desc", label: "Amount: high to low" },
  { value: "amount_asc", label: "Amount: low to high" },
];

const toIsoStart = (value: string) => (value ? new Date(`${value}T00:00:00.000Z`).toISOString() : undefined);
const toIsoEnd = (value: string) => (value ? new Date(`${value}T23:59:59.999Z`).toISOString() : undefined);

export default function AdminPaymentsPage() {
  const { call, session, isAdmin } = useAdminApi();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<AdminPaymentStatus | "all">("all");
  const [currencyInput, setCurrencyInput] = useState("");
  const [currency, setCurrency] = useState("");
  const [createdFromInput, setCreatedFromInput] = useState("");
  const [createdToInput, setCreatedToInput] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [sort, setSort] = useState<AdminPaymentSort>("newest");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminPayment | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [filterErrors, setFilterErrors] = useState<{ currency?: string; createdTo?: string }>({});

  const load = useCallback(async (): Promise<AdminPaymentListData> => {
    return listAdminPayments(call, {
      page,
      limit,
      search: search || undefined,
      paymentStatus: paymentStatus === "all" ? undefined : paymentStatus,
      currency: currency || undefined,
      createdFrom: createdFrom ? toIsoStart(createdFrom) : undefined,
      createdTo: createdTo ? toIsoEnd(createdTo) : undefined,
      sort,
    });
  }, [call, page, limit, search, paymentStatus, currency, createdFrom, createdTo, sort]);

  const { state, refetch } = useCustomerResource<AdminPaymentListData>(
    `admin-payments:${session?.user?.id ?? "anon"}:${page}:${limit}:${search}:${paymentStatus}:${currency}:${createdFrom}:${createdTo}:${sort}`,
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
      const message = getApiMessage(err, "Could not load payment details.");
      setDetail(null);
      setDetailError(message);
      toast.error("Could not load payment details", message);
    } finally {
      setDetailLoading(false);
    }
  }, [call, toast]);

  const openDetail = (id: string) => {
    setSelectedId(id);
    void loadDetail(id);
  };

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { currency?: string; createdTo?: string } = {};
    const nextCurrency = currencyInput.trim().toUpperCase();
    if (nextCurrency && !/^[A-Z]{3}$/.test(nextCurrency)) {
      nextErrors.currency = "Use a 3-letter currency code, e.g. USD.";
    }
    if (createdFromInput && createdToInput && createdFromInput > createdToInput) {
      nextErrors.createdTo = "The To date must be on or after the From date.";
    }
    setFilterErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setPage(1);
    setSearch(searchInput.trim());
    setCurrency(nextCurrency);
    setCreatedFrom(createdFromInput);
    setCreatedTo(createdToInput);
  };

  const resetFilters = () => {
    setFilterErrors({});
    setSearchInput("");
    setSearch("");
    setPaymentStatus("all");
    setCurrencyInput("");
    setCurrency("");
    setCreatedFromInput("");
    setCreatedToInput("");
    setCreatedFrom("");
    setCreatedTo("");
    setSort("newest");
    setPage(1);
  };

  return (
    <AdminShell title="Payment monitoring" description="Read-only payment visibility from real payment records.">
      <div className="mb-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-900">
        Read-only monitoring only. No manual &quot;mark as paid&quot; action is available. Stripe session/payment intent IDs and secrets are not exposed.
      </div>

      <form onSubmit={applyFilters} noValidate className="mb-6 grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border)] bg-white p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-[1.2fr_auto_auto_auto_auto_auto_auto] xl:items-end">
        <div className="min-w-0 sm:col-span-2 xl:col-span-1">
          <label htmlFor="pay-search" className="mb-1 block text-sm font-medium text-gray-700">Search</label>
          <input id="pay-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
            placeholder="Payment/request/customer ID or customer name/email" />
        </div>
        <div>
          <label htmlFor="pay-status" className="mb-1 block text-sm font-medium text-gray-700">Payment status</label>
          <select id="pay-status" value={paymentStatus} onChange={(e) => { setPaymentStatus(e.target.value as AdminPaymentStatus | "all"); setPage(1); }}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
            <option value="all">All</option>
            {PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{PAYMENT_STATUS_LABELS[s]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="pay-currency" className="mb-1 block text-sm font-medium text-gray-700">Currency</label>
          <input id="pay-currency" value={currencyInput} onChange={(e) => { setCurrencyInput(e.target.value.toUpperCase()); setFilterErrors((p) => ({ ...p, currency: undefined })); }} maxLength={3}
            aria-invalid={Boolean(filterErrors.currency)} aria-describedby={filterErrors.currency ? "pay-currency-error" : undefined}
            className={`w-full rounded-lg border bg-white px-4 py-2.5 text-sm uppercase text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${filterErrors.currency ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} placeholder="USD" />
          <FieldError id="pay-currency-error" message={filterErrors.currency} />
        </div>
        <div>
          <label htmlFor="pay-from" className="mb-1 block text-sm font-medium text-gray-700">From</label>
          <input id="pay-from" type="date" value={createdFromInput} onChange={(e) => { setCreatedFromInput(e.target.value); setFilterErrors((p) => ({ ...p, createdTo: undefined })); }}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" />
        </div>
        <div>
          <label htmlFor="pay-to" className="mb-1 block text-sm font-medium text-gray-700">To</label>
          <input id="pay-to" type="date" value={createdToInput} onChange={(e) => { setCreatedToInput(e.target.value); setFilterErrors((p) => ({ ...p, createdTo: undefined })); }}
            aria-invalid={Boolean(filterErrors.createdTo)} aria-describedby={filterErrors.createdTo ? "pay-to-error" : undefined}
            className={`w-full rounded-lg border bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${filterErrors.createdTo ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
          <FieldError id="pay-to-error" message={filterErrors.createdTo} />
        </div>
        <div>
          <label htmlFor="pay-sort" className="mb-1 block text-sm font-medium text-gray-700">Sort</label>
          <select id="pay-sort" value={sort} onChange={(e) => { setSort(e.target.value as AdminPaymentSort); setPage(1); }}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
            {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Apply</button>
          <button type="button" onClick={resetFilters} className="rounded-lg px-4 py-2.5 text-sm font-semibold text-[var(--muted)] hover:bg-gray-100">Reset</button>
        </div>
      </form>

      {data && !loading && !error && <p className="mb-4 text-sm text-[var(--muted)]">{data.pagination.total} payment{data.pagination.total === 1 ? "" : "s"} total</p>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {error ? (
            <ErrorState message={error} onRetry={() => void refetch()} />
          ) : loading ? (
            <TableSkeleton rows={8} columns={5} label="Loading payments" />
          ) : !data || data.payments.length === 0 ? (
            <EmptyState title="No payments found" description="Try adjusting search or filters." />
          ) : (
            <>
              <div className="eco-card min-w-0 overflow-x-auto overflow-y-hidden">
                <table className="min-w-full divide-y divide-[var(--border)] text-sm">
                  <thead className="bg-[var(--surface-muted)] text-left text-[var(--muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Payment</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Request</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Status / Dates</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {data.payments.map((p) => (
                      <tr key={p.id} className={selectedId === p.id ? "bg-green-50/50" : ""}>
                        <td className="px-4 py-3 align-top">
                          <button type="button" onClick={() => openDetail(p.id)} className="text-left">
                            <p className="font-mono text-xs text-[var(--muted)]">{p.id}</p>
                            <p className="mt-1 text-xs text-[var(--muted)]">Created {formatDate(p.createdAt)}</p>
                          </button>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p className="font-medium text-[var(--foreground)]">{p.customer?.name ?? "Unknown"}</p>
                          <p className="text-xs text-[var(--muted)]">{p.customer?.email ?? "-"}</p>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p className="font-mono text-xs text-[var(--muted)]">{p.collectionRequest?.id ?? "-"}</p>
                          <p className="mt-1 text-xs text-[var(--muted)]">{p.collectionRequest?.pickupAddress ?? "No request summary"}</p>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p className="font-medium text-[var(--foreground)]">{formatAmount(p.amount)} {p.currency}</p>
                          {p.collectionRequest?.finalAmount !== null && p.collectionRequest?.finalAmount !== undefined && (
                            <p className="mt-1 text-xs text-[var(--muted)]">Request final: {formatAmount(p.collectionRequest.finalAmount)}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-col gap-2">
                            <StatusBadge label={PAYMENT_STATUS_LABELS[p.paymentStatus]} tone={PAYMENT_STATUS_TONES[p.paymentStatus]} />
                            <p className="text-xs text-[var(--muted)]">Paid: {p.paidAt ? formatDate(p.paidAt) : "-"}</p>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} limit={limit} onPageChange={(p)=>setPage(p)} onLimitChange={(n)=>{setLimit(n); setPage(1);}} itemLabel="payments" />
            </>
          )}
        </div>

        <aside className="eco-card min-w-0 p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Payment details</h2>
            {selectedId && <button type="button" onClick={() => void loadDetail(selectedId)} className="text-sm font-semibold text-[var(--primary)] hover:underline">Refresh</button>}
          </div>
          {!selectedId ? (
            <p className="mt-4 text-sm text-[var(--muted)]">Select a payment to view safe transaction details.</p>
          ) : detailLoading ? (
            <InlineDetailSkeleton label="Loading payment details" lines={6} />
          ) : detailError ? (
            <div className="mt-4"><ErrorState message={detailError} onRetry={() => void loadDetail(selectedId)} /></div>
          ) : detail ? (
            <div className="mt-4 space-y-4 text-sm text-gray-700">
              <p><span className="font-medium text-[var(--foreground)]">Payment ID:</span> <span className="font-mono text-xs">{detail.id}</span></p>
              <p><span className="font-medium text-[var(--foreground)]">Customer:</span> {detail.customer?.name ?? "Unknown"} {detail.customer?.email ? `(${detail.customer.email})` : ""}</p>
              <p><span className="font-medium text-[var(--foreground)]">Amount:</span> {formatAmount(detail.amount)} {detail.currency}</p>
              <p><span className="font-medium text-[var(--foreground)]">Payment status:</span> {PAYMENT_STATUS_LABELS[detail.paymentStatus]}</p>
              <p><span className="font-medium text-[var(--foreground)]">Paid at:</span> {detail.paidAt ? formatDate(detail.paidAt) : "-"}</p>
              <p><span className="font-medium text-[var(--foreground)]">Created:</span> {formatDate(detail.createdAt)}</p>
              <p><span className="font-medium text-[var(--foreground)]">Updated:</span> {formatDate(detail.updatedAt)}</p>
              <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                <p className="font-medium text-[var(--foreground)]">Collection request (safe summary)</p>
                {detail.collectionRequest ? (
                  <div className="mt-2 space-y-2">
                    <p><span className="font-medium text-[var(--foreground)]">Request ID:</span> <span className="font-mono text-xs">{detail.collectionRequest.id}</span></p>
                    <p><span className="font-medium text-[var(--foreground)]">Pickup:</span> {detail.collectionRequest.pickupAddress ?? "-"}</p>
                    <p><span className="font-medium text-[var(--foreground)]">Preferred date:</span> {detail.collectionRequest.preferredPickupDate ? formatDate(detail.collectionRequest.preferredPickupDate) : "-"}</p>
                    <p><span className="font-medium text-[var(--foreground)]">Final amount:</span> {formatAmount(detail.collectionRequest.finalAmount)}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {detail.collectionRequest.collectionStatus && <StatusBadge label={formatCollectionStatus(detail.collectionRequest.collectionStatus)} tone={collectionStatusTone(detail.collectionRequest.collectionStatus)} />}
                      {detail.collectionRequest.paymentStatus && <StatusBadge label={`Payment: ${formatPaymentStatus(detail.collectionRequest.paymentStatus)}`} tone={paymentStatusTone(detail.collectionRequest.paymentStatus)} />}
                    </div>
                  </div>
                ) : <p className="mt-2 text-[var(--muted)]">No collection request summary available.</p>}
              </div>
              <p className="text-xs text-[var(--muted)]">Sensitive Stripe identifiers/secrets are not shown.</p>
            </div>
          ) : null}
        </aside>
      </div>
    </AdminShell>
  );
}


