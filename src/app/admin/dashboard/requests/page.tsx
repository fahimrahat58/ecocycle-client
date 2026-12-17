"use client";

import { useCallback, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  assignOperatorToRequest,
  getAdminCollectionRequest,
  listAdminCollectionRequests,
  listAdminOperators,
  reassignOperatorToRequest,
  setRequestFinalAmount,
  type AdminCollectionRequestDetail,
  type AdminCollectionRequestListData,
  type AdminOperator,
} from "@/lib/admin-api";
import { COLLECTION_STATUSES, REQUEST_PAYMENT_STATUSES, type CollectionStatus, type RequestPaymentStatus } from "@/lib/customer-api";
import { collectionStatusTone, formatAmount, formatCollectionStatus, formatDate, formatPaymentStatus, paymentStatusTone } from "@/lib/request-display";

type StatusFilter = CollectionStatus | "all";
type PaymentFilter = RequestPaymentStatus | "all";

export default function AdminRequestsPage() {
  const { call, session, isAdmin } = useAdminApi();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [collectionStatus, setCollectionStatus] = useState<StatusFilter>("all");
  const [paymentStatus, setPaymentStatus] = useState<PaymentFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminCollectionRequestDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [operators, setOperators] = useState<AdminOperator[] | null>(null);
  const [operatorsError, setOperatorsError] = useState("");
  const [operatorId, setOperatorId] = useState("");
  const [finalAmount, setFinalAmount] = useState("");
  const [actionBusy, setActionBusy] = useState<"assign" | "reassign" | "amount" | null>(null);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const load = useCallback(async (): Promise<AdminCollectionRequestListData> => {
    return listAdminCollectionRequests(call, {
      page,
      limit: 10,
      search: search || undefined,
      collectionStatus: collectionStatus === "all" ? undefined : collectionStatus,
      paymentStatus: paymentStatus === "all" ? undefined : paymentStatus,
    });
  }, [call, page, search, collectionStatus, paymentStatus]);

  const { state, refetch } = useCustomerResource<AdminCollectionRequestListData>(
    `admin-requests:${session?.user?.id ?? "anon"}:${page}:${search}:${collectionStatus}:${paymentStatus}`,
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
      const next = await getAdminCollectionRequest(call, id);
      setDetail(next);
      setOperatorId(next.assignedOperator?.id ?? "");
      setFinalAmount(next.finalAmount !== null ? String(next.finalAmount) : "");
    } catch (err) {
      setDetail(null);
      setDetailError(getApiMessage(err));
    } finally {
      setDetailLoading(false);
    }
  }, [call]);

  const ensureOperators = useCallback(async () => {
    if (operators || operatorsError) return;
    try {
      const res = await listAdminOperators(call, { page: 1, limit: 100 });
      setOperators(res.operators);
    } catch (err) {
      setOperatorsError(getApiMessage(err));
    }
  }, [call, operators, operatorsError]);

  const openDetail = (id: string) => {
    setSelectedId(id);
    setActionError("");
    setActionSuccess("");
    void loadDetail(id);
    void ensureOperators();
  };

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const refreshAll = async (id: string) => {
    await Promise.all([refetch(), loadDetail(id)]);
  };

  const handleAssign = async () => {
    if (!detail || !operatorId || actionBusy) return;
    if (!window.confirm("Assign this operator to the request?")) return;
    setActionBusy("assign");
    setActionError("");
    setActionSuccess("");
    try {
      await assignOperatorToRequest(call, detail.id, operatorId);
      await refreshAll(detail.id);
      setActionSuccess("Operator assigned successfully.");
    } catch (err) {
      setActionError(getApiMessage(err));
    } finally {
      setActionBusy(null);
    }
  };

  const handleReassign = async () => {
    if (!detail || !operatorId || actionBusy) return;
    if (!window.confirm("Reassign this request to the selected operator?")) return;
    setActionBusy("reassign");
    setActionError("");
    setActionSuccess("");
    try {
      await reassignOperatorToRequest(call, detail.id, operatorId);
      await refreshAll(detail.id);
      setActionSuccess("Operator reassigned successfully.");
    } catch (err) {
      setActionError(getApiMessage(err));
    } finally {
      setActionBusy(null);
    }
  };

  const handleFinalAmount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || actionBusy) return;
    const amount = Number(finalAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setActionError("Enter a valid final amount greater than 0.");
      return;
    }
    if (!window.confirm(`Set final amount to ${amount}? This must follow backend rules.`)) return;
    setActionBusy("amount");
    setActionError("");
    setActionSuccess("");
    try {
      await setRequestFinalAmount(call, detail.id, amount);
      await refreshAll(detail.id);
      setActionSuccess("Final amount updated successfully.");
    } catch (err) {
      setActionError(getApiMessage(err));
    } finally {
      setActionBusy(null);
    }
  };

  const canSetFinalAmount = detail ? detail.paymentStatus !== "PAID" : false;
  const canAssign = detail ? (detail.collectionStatus === "PENDING" || detail.collectionStatus === "ASSIGNED") : false;
  const showAssign = detail?.collectionStatus === "PENDING";
  const showReassign = detail?.collectionStatus === "ASSIGNED";

  return (
    <AdminShell title="Collection requests" description="Review requests, inspect details, and use existing admin actions where allowed.">
      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_auto_auto_auto] lg:items-end">
        <form onSubmit={onSearch} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="req-search" className="mb-1 block text-sm font-medium text-gray-700">Search</label>
            <input id="req-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
              placeholder="Address, details, time, or ID" />
          </div>
          <button type="submit" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">Search</button>
        </form>
        <div>
          <label htmlFor="req-status" className="mb-1 block text-sm font-medium text-gray-700">Collection status</label>
          <select id="req-status" value={collectionStatus} onChange={(e) => { setCollectionStatus(e.target.value as StatusFilter); setPage(1); }}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100">
            <option value="all">All</option>
            {COLLECTION_STATUSES.map((s) => <option key={s} value={s}>{formatCollectionStatus(s)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="req-pay" className="mb-1 block text-sm font-medium text-gray-700">Payment status</label>
          <select id="req-pay" value={paymentStatus} onChange={(e) => { setPaymentStatus(e.target.value as PaymentFilter); setPage(1); }}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100">
            <option value="all">All</option>
            {REQUEST_PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{formatPaymentStatus(s)}</option>)}
          </select>
        </div>
        {data && !loading && !error && <p className="text-sm text-gray-500">{data.pagination.total} request{data.pagination.total === 1 ? "" : "s"} • Page {data.pagination.page} of {data.pagination.totalPages}</p>}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div>
          {error ? (
            <ErrorState message={error} onRetry={() => void refetch()} />
          ) : loading ? (
            <div role="status" className="space-y-4"><LoadingState label="Loading requests..." /><LoadingState label="Loading requests..." /></div>
          ) : !data || data.collectionRequests.length === 0 ? (
            <EmptyState title="No collection requests found" description="Try adjusting search or filters." />
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50 text-left text-gray-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Request</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Category / Operator</th>
                      <th className="px-4 py-3 font-semibold">Pickup</th>
                      <th className="px-4 py-3 font-semibold">Amounts</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.collectionRequests.map((r) => (
                      <tr key={r.id} className={selectedId === r.id ? "bg-green-50/50" : ""}>
                        <td className="px-4 py-3 align-top">
                          <button type="button" onClick={() => openDetail(r.id)} className="text-left">
                            <p className="font-mono text-xs text-gray-600">{r.id}</p>
                            <p className="mt-1 text-xs text-gray-500">Created {formatDate(r.createdAt)}</p>
                          </button>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p className="font-medium text-gray-900">{r.customer?.name ?? "Unknown"}</p>
                          <p className="text-xs text-gray-500">{r.customer?.email ?? "—"}</p>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p>{r.wasteCategory?.name ?? "Unknown category"}</p>
                          <p className="mt-1 text-xs text-gray-500">Area: {r.serviceArea?.name ?? "Not specified"}{r.serviceArea?.description ? ` (${r.serviceArea.description})` : ""}</p>
                          <p className="mt-1 text-xs text-gray-500">Operator: {r.assignedOperator?.name ?? "Unassigned"}</p>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p className="max-w-[16rem] truncate" title={r.pickupAddress}>{r.pickupAddress}</p>
                          <p className="mt-1 text-xs text-gray-500">{formatDate(r.preferredPickupDate)} • {r.preferredPickupTime}</p>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p>Est: {formatAmount(r.estimatedAmount)}</p>
                          <p className="mt-1">Final: {formatAmount(r.finalAmount)}</p>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="flex flex-col gap-2">
                            <StatusBadge label={formatCollectionStatus(r.collectionStatus)} tone={collectionStatusTone(r.collectionStatus)} />
                            <StatusBadge label={`Payment: ${formatPaymentStatus(r.paymentStatus)}`} tone={paymentStatusTone(r.paymentStatus)} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(data.pagination.hasPrevious || data.pagination.hasNext) && (
                <nav aria-label="Request pagination" className="mt-6 flex items-center justify-center gap-4">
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
            <h2 className="text-lg font-semibold text-gray-900">Request details</h2>
            {selectedId && <button type="button" onClick={() => void loadDetail(selectedId)} className="text-sm font-semibold text-green-700 hover:text-green-800">Refresh</button>}
          </div>
          {!selectedId ? (
            <p className="mt-4 text-sm text-gray-500">Select a request to view full admin details and available actions.</p>
          ) : detailLoading ? (
            <div className="mt-4"><LoadingState label="Loading request details..." /></div>
          ) : detailError ? (
            <div className="mt-4"><ErrorState message={detailError} onRetry={() => void loadDetail(selectedId)} /></div>
          ) : detail ? (
            <div className="mt-4 space-y-5">
              <div className="space-y-2 text-sm text-gray-700">
                <p><span className="font-medium text-gray-900">ID:</span> <span className="font-mono text-xs">{detail.id}</span></p>
                <p><span className="font-medium text-gray-900">Customer:</span> {detail.customer?.name ?? "Unknown"} {detail.customer?.email ? `(${detail.customer.email})` : ""}</p>
                <p><span className="font-medium text-gray-900">Category:</span> {detail.wasteCategory?.name ?? "Unknown"}</p>
                <p><span className="font-medium text-gray-900">Service area:</span> {detail.serviceArea?.name ?? "Not specified"}{detail.serviceArea?.description ? ` (${detail.serviceArea.description})` : ""}</p>
                <p><span className="font-medium text-gray-900">Assigned operator:</span> {detail.assignedOperator ? `${detail.assignedOperator.name} (${detail.assignedOperator.email})` : "Unassigned"}</p>
                <p><span className="font-medium text-gray-900">Pickup:</span> {detail.pickupAddress}</p>
                <p><span className="font-medium text-gray-900">Preferred time:</span> {formatDate(detail.preferredPickupDate)} • {detail.preferredPickupTime}</p>
                <p><span className="font-medium text-gray-900">Quantity:</span> {detail.quantity} {detail.unit}</p>
                <p><span className="font-medium text-gray-900">Estimated / Final:</span> {formatAmount(detail.estimatedAmount)} / {formatAmount(detail.finalAmount)}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <StatusBadge label={formatCollectionStatus(detail.collectionStatus)} tone={collectionStatusTone(detail.collectionStatus)} />
                  <StatusBadge label={`Payment: ${formatPaymentStatus(detail.paymentStatus)}`} tone={paymentStatusTone(detail.paymentStatus)} />
                </div>
              </div>

              <div className="rounded-xl bg-gray-50 p-4 text-sm">
                <p className="font-medium text-gray-900">Waste details</p>
                <p className="mt-2 whitespace-pre-wrap text-gray-700">{detail.wasteDetails}</p>
                {detail.additionalNotes && <><p className="mt-3 font-medium text-gray-900">Additional notes</p><p className="mt-2 whitespace-pre-wrap text-gray-700">{detail.additionalNotes}</p></>}
              </div>

              {actionSuccess && <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{actionSuccess}</div>}
              {actionError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{actionError}</div>}

              <div className="space-y-4 border-t border-gray-200 pt-4">
                <div>
                  <p className="text-sm font-semibold text-gray-900">Assignment (existing workflow)</p>
                  <p className="mt-1 text-xs text-gray-500">Backend enforces eligibility rules. Use assign for pending requests, reassign for assigned requests.</p>
                  {operatorsError ? <p className="mt-2 text-sm text-red-600">{operatorsError}</p> : (
                    <select value={operatorId} onChange={(e) => setOperatorId(e.target.value)} disabled={!canAssign || actionBusy !== null}
                      className="mt-3 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 disabled:bg-gray-50">
                      <option value="">Select operator</option>
                      {(operators ?? []).map((op) => <option key={op.id} value={op.id}>{op.name} ({op.email})</option>)}
                    </select>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {showAssign && <button type="button" onClick={() => void handleAssign()} disabled={!operatorId || actionBusy !== null}
                      className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60">{actionBusy === "assign" ? "Assigning..." : "Assign operator"}</button>}
                    {showReassign && <button type="button" onClick={() => void handleReassign()} disabled={!operatorId || actionBusy !== null}
                      className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">{actionBusy === "reassign" ? "Reassigning..." : "Reassign operator"}</button>}
                    {!canAssign && <p className="text-xs text-gray-500">Assignment is only available for PENDING/ASSIGNED requests.</p>}
                  </div>
                </div>

                <form onSubmit={handleFinalAmount} className="border-t border-gray-200 pt-4">
                  <p className="text-sm font-semibold text-gray-900">Set final amount (existing workflow)</p>
                  <p className="mt-1 text-xs text-gray-500">Backend enforces collected/unpaid rules. No payment status is changed by this action.</p>
                  <div className="mt-3 flex gap-2">
                    <input type="number" min="0" step="0.01" value={finalAmount} onChange={(e) => setFinalAmount(e.target.value)} disabled={!canSetFinalAmount || actionBusy !== null}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 disabled:bg-gray-50" placeholder="e.g. 1500" />
                    <button type="submit" disabled={!canSetFinalAmount || actionBusy !== null}
                      className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60">{actionBusy === "amount" ? "Saving..." : "Save"}</button>
                  </div>
                  {!canSetFinalAmount && <p className="mt-2 text-xs text-gray-500">Final amount cannot be changed for a PAID request.</p>}
                </form>
              </div>
            </div>
          ) : null}
        </aside>
      </div>
    </AdminShell>
  );
}

