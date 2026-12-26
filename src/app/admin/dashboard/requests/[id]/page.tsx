"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminShell from "@/components/admin/admin-shell";
import { AdminRequestDetailsView } from "@/components/admin/request-details-view";
import { ErrorState, FieldError } from "@/components/customer/feedback";
import { InlineDetailSkeleton } from "@/components/ui/skeletons";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useAdminApi } from "@/hooks/use-admin-api";
import { getApiMessage } from "@/lib/api";
import { syncAfterAdminRequestMutation } from "@/lib/resource-sync";
import {
  approveAdminCollectionRequest,
  assignOperatorToRequest,
  getAdminCollectionRequest,
  listAdminOperators,
  listAdminPayments,
  reassignOperatorToRequest,
  rejectAdminCollectionRequest,
  type AdminCollectionRequestDetail,
  type AdminOperator,
  type AdminPayment,
} from "@/lib/admin-api";
import { formatRequestNumber, nextRequiredStep } from "@/lib/request-display";

type ActionBusy = "approve" | "reject" | "assign" | "reassign" | null;

const PRIMARY_BUTTON = "rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60";
const isObjectId = (v: string) => /^[0-9a-fA-F]{24}$/.test(v);

export default function AdminRequestDetailPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const { call, isAdmin } = useAdminApi();
  const toast = useToast();
  const confirm = useConfirm();

  const [detail, setDetail] = useState<AdminCollectionRequestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const invalidId = !id || !isObjectId(id);
  const [operators, setOperators] = useState<AdminOperator[] | null>(null);
  const [operatorsError, setOperatorsError] = useState("");
  const [payments, setPayments] = useState<AdminPayment[] | null>(null);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentsError, setPaymentsError] = useState("");
  const [operatorId, setOperatorId] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [actionBusy, setActionBusy] = useState<ActionBusy>(null);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [operatorFieldError, setOperatorFieldError] = useState("");
  const [reasonFieldError, setReasonFieldError] = useState("");

  const applyDetail = useCallback((next: AdminCollectionRequestDetail) => {
    setDetail(next);
    setOperatorId(next.assignedOperator?.id ?? "");
    if (!next.rejectionReason) setRejectReason("");
  }, []);

  const loadPayments = useCallback(async (requestId: string) => {
    setPaymentsLoading(true);
    setPaymentsError("");
    try {
      const res = await listAdminPayments(call, { page: 1, limit: 20, search: requestId });
      setPayments((res.payments ?? []).filter((p) => p.collectionRequest?.id === requestId));
    } catch (err) {
      setPaymentsError(getApiMessage(err));
      setPayments(null);
    } finally {
      setPaymentsLoading(false);
    }
  }, [call]);

  const loadDetail = useCallback(async (requestId: string) => {
    setError("");
    setNotFound(false);
    try {
      const next = await getAdminCollectionRequest(call, requestId);
      applyDetail(next);
      void loadPayments(requestId);
      return next;
    } catch (err) {
      const msg = getApiMessage(err);
      const status = (err as { status?: number })?.status;
      if (status === 404 || /not found/i.test(msg)) setNotFound(true);
      else setError(msg);
      setDetail(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [call, applyDetail, loadPayments]);

  const ensureOperators = useCallback(async () => {
    if (operators || operatorsError) return;
    try {
      const res = await listAdminOperators(call, { page: 1, limit: 100, activeOnly: "true" });
      setOperators(res.operators);
    } catch (err) { setOperatorsError(getApiMessage(err)); }
  }, [call, operators, operatorsError]);

  useEffect(() => {
    if (!isAdmin || invalidId) return;
    let cancelled = false;
    void Promise.resolve().then(async () => {
      if (cancelled) return;
      setLoading(true);
      await Promise.all([loadDetail(id), ensureOperators()]);
    });
    return () => { cancelled = true; };
  }, [id, invalidId, isAdmin, loadDetail, ensureOperators]);

  const refreshAll = async (requestId: string) => {
    syncAfterAdminRequestMutation();
    await loadDetail(requestId);
  };

  const runSimpleAction = async (
    busyAction: Exclude<ActionBusy, null>,
    operation: () => Promise<unknown>,
    successMessage: string,
    failureTitle: string,
  ) => {
    if (!detail || actionBusy) return;
    setActionBusy(busyAction); setActionError(""); setActionSuccess("");
    try {
      await operation();
      await refreshAll(detail.id);
      setActionSuccess(successMessage);
      toast.success(successMessage);
    } catch (err) {
      const message = getApiMessage(err);
      setActionError(message);
      toast.error(failureTitle, message);
    } finally { setActionBusy(null); }
  };

  const status = detail?.collectionStatus ?? null;
  // Step 2: only REQUESTED requests can be approved (with an assigned operator) or rejected.
  const canApprove = status === "REQUESTED" || status === "PENDING";
  const canReject = canApprove && detail?.paymentStatus !== "PAID" && detail?.paymentStatus !== "PENDING";
  // Standalone assignment is only for an already-APPROVED request without an operator.
  const showAssign = status === "APPROVED" && !detail?.assignedOperator;
  // Reassignment is allowed before collection starts only.
  const showReassign = Boolean(detail?.assignedOperator) && ["APPROVED", "ASSIGNED", "SCHEDULED"].includes(status ?? "");
  const canPickOperator = canApprove || showAssign || showReassign;
  const assignedOperatorName = detail?.assignedOperator?.name ?? null;

  const handleApprove = async () => {
    if (!detail || actionBusy) return;
    if (!operatorId) {
      const msg = "Select an active operator before approving. Approval must assign an operator.";
      setOperatorFieldError(msg);
      setActionError(msg);
      return;
    }
    setOperatorFieldError("");
    const ok = await confirm({ title: "Approve and assign?", description: "This request will be approved and the selected operator will be assigned. The operator will then confirm the pickup schedule.", confirmLabel: "Approve and assign", tone: "default" });
    if (!ok) return;
    await runSimpleAction("approve", () => approveAdminCollectionRequest(call, detail.id, { operatorId }), "Request approved and operator assigned successfully.", "Request approval failed");
  };
  const handleReject = async () => {
    if (!detail || actionBusy) return;
    const reason = rejectReason.trim();
    if (reason.length < 5) {
      const msg = "Rejection reason is required (minimum 5 characters).";
      setReasonFieldError(msg);
      setActionError(msg);
      return;
    }
    setReasonFieldError("");
    const ok = await confirm({ title: "Reject request?", description: "This request will be rejected. This action cannot be undone.", confirmLabel: "Reject request", cancelLabel: "Go back", tone: "danger" });
    if (!ok) return;
    await runSimpleAction("reject", () => rejectAdminCollectionRequest(call, detail.id, reason), "Request rejected successfully.", "Request rejection failed");
  };
  const handleAssign = async () => {
    if (!detail || !operatorId || actionBusy) return;
    const ok = await confirm({ title: "Assign operator?", description: "The selected operator will be assigned to this approved request.", confirmLabel: "Assign", tone: "default" });
    if (!ok) return;
    await runSimpleAction("assign", () => assignOperatorToRequest(call, detail.id, operatorId), "Operator assigned successfully.", "Operator assignment failed");
  };
  const handleReassign = async () => {
    if (!detail || !operatorId || actionBusy) return;
    if (detail.assignedOperator?.id === operatorId) {
      const msg = "This operator is already assigned to the request.";
      setOperatorFieldError(msg);
      setActionError(msg);
      return;
    }
    setOperatorFieldError("");
    const ok = await confirm({ title: "Reassign operator?", description: "This request will be reassigned to the selected operator.", confirmLabel: "Reassign", tone: "warning" });
    if (!ok) return;
    await runSimpleAction("reassign", () => reassignOperatorToRequest(call, detail.id, operatorId), "Operator reassigned successfully.", "Operator reassignment failed");
  };

  const busy = actionBusy !== null;

  return (
    <AdminShell title={detail ? `Request ${formatRequestNumber(detail.id)}` : "Request details"} description="Full collection request details and authorized admin actions.">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/dashboard/requests" className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">← Back to requests</Link>
        {id && isObjectId(id) && <button type="button" onClick={() => { setLoading(true); void loadDetail(id); }} disabled={loading} className="text-sm font-semibold text-[var(--primary)] hover:underline disabled:opacity-60">Refresh</button>}
      </div>

      {invalidId ? (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-8 text-center">
          <p className="text-base font-semibold text-[var(--foreground)]">Request not found</p>
          <p className="mt-2 text-sm text-[var(--muted)]">This collection request link is invalid.</p>
          <Link href="/admin/dashboard/requests" className="mt-4 inline-flex rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Back to requests</Link>
        </div>
      ) : loading ? (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-6"><InlineDetailSkeleton label="Loading request details" lines={10} /></div>
      ) : notFound ? (
        <div className="rounded-2xl border border-[var(--border)] bg-white p-8 text-center">
          <p className="text-base font-semibold text-[var(--foreground)]">Request not found</p>
          <p className="mt-2 text-sm text-[var(--muted)]">This collection request does not exist or the link is invalid.</p>
          <Link href="/admin/dashboard/requests" className="mt-4 inline-flex rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Back to requests</Link>
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => { if (id && isObjectId(id)) void loadDetail(id); }} />
      ) : detail ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <AdminRequestDetailsView detail={detail} payments={payments} paymentsLoading={paymentsLoading} paymentsError={paymentsError} />
          </div>

          <aside className="min-w-0 space-y-5 self-start rounded-2xl border border-[var(--border)] bg-white p-5 xl:sticky xl:top-6">
            <div>
              <h2 className="text-base font-semibold text-[var(--foreground)]">Admin actions</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">Only actions valid for the current request state are shown. The backend enforces workflow rules.</p>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)]">
              <span className="font-semibold text-[var(--foreground)]">Next required step: </span>
              {nextRequiredStep(detail.collectionStatus)}
            </div>

            {actionSuccess && <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{actionSuccess}</div>}
            {actionError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{actionError}</div>}

            <div className="space-y-4">
              {canApprove && (
                <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                  <p className="text-sm font-semibold text-green-900">Approve request</p>
                  <p className="mt-1 text-xs text-green-800">
                    Approving requires assigning an active operator. The request moves to APPROVED and the operator is notified to confirm the pickup schedule.
                  </p>
                  <button type="button" onClick={() => void handleApprove()} disabled={busy || !operatorId} className={`mt-3 ${PRIMARY_BUTTON}`}>
                    {actionBusy === "approve" ? "Approving..." : "Approve and assign operator"}
                  </button>
                  {!operatorId && <p className="mt-2 text-xs text-green-900">Select an active operator below first.</p>}
                </div>
              )}
              {canReject && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                  <p className="text-sm font-semibold text-red-900">Reject request</p>
                  <p className="mt-1 text-xs text-red-800">A rejection reason is required. Only REQUESTED requests can be rejected.</p>
                  <label htmlFor="admin-reject-reason" className="mt-3 mb-1 block text-xs font-medium text-red-900">Rejection reason</label>
                  <textarea id="admin-reject-reason" value={rejectReason} onChange={(e) => { setRejectReason(e.target.value); setReasonFieldError(""); setActionError(""); }} rows={3} maxLength={1000} disabled={busy}
                    aria-invalid={Boolean(reasonFieldError)} aria-describedby={reasonFieldError ? "admin-reject-reason-error" : undefined}
                    className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:ring-2 disabled:bg-[var(--surface-muted)] ${reasonFieldError ? "border-red-500 ring-2 ring-red-100" : "border-red-200 focus:border-red-500 focus:ring-red-100"}`} placeholder="Explain why this request is being rejected..." />
                  {reasonFieldError ? (
                    <FieldError id="admin-reject-reason-error" message={reasonFieldError} />
                  ) : rejectReason.length > 0 && rejectReason.trim().length < 5 ? (
                    <p className="mt-1.5 text-xs text-red-700">At least 5 characters required ({rejectReason.trim().length}/5).</p>
                  ) : null}
                  <button type="button" onClick={() => void handleReject()} disabled={busy || rejectReason.trim().length < 5} className="mt-3 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60">{actionBusy === "reject" ? "Rejecting..." : "Reject request"}</button>
                </div>
              )}

              <div className="space-y-3 border-t border-[var(--border)] pt-4">
                <p className="text-sm font-semibold text-[var(--foreground)]">Operator assignment</p>
                {assignedOperatorName && (
                  <p className="text-xs text-[var(--muted)]">
                    Currently assigned: <span className="font-semibold text-[var(--foreground)]">{assignedOperatorName}</span>
                  </p>
                )}
                {canPickOperator ? (
                  <>
                    <label htmlFor="admin-operator-select" className="mb-1 block text-sm font-medium text-gray-700">Active operator</label>
                    {operatorsError ? <p className="mt-2 text-sm text-red-600">{operatorsError}</p> : (
                      <select id="admin-operator-select" value={operatorId} onChange={(e) => { setOperatorId(e.target.value); setOperatorFieldError(""); setActionError(""); }} disabled={busy}
                        aria-invalid={Boolean(operatorFieldError)} aria-describedby={operatorFieldError ? "admin-operator-select-error" : undefined}
                        className={`mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-[var(--foreground)] disabled:bg-[var(--surface-muted)] ${operatorFieldError ? "border-red-400 bg-red-50/40" : "border-gray-300"}`}>
                        <option value="">Select operator</option>
                        {(operators ?? []).map((op) => <option key={op.id} value={op.id}>{op.name} ({op.email})</option>)}
                      </select>
                    )}
                    <FieldError id="admin-operator-select-error" message={operatorFieldError} />
                    {!operatorsError && (operators?.length ?? 0) === 0 && <p className="mt-2 text-xs text-[var(--muted)]">No active operators available.</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {showAssign && <button type="button" onClick={() => void handleAssign()} disabled={!operatorId || busy} className={PRIMARY_BUTTON}>{actionBusy === "assign" ? "Assigning..." : "Assign operator"}</button>}
                      {showReassign && <button type="button" onClick={() => void handleReassign()} disabled={!operatorId || busy} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">{actionBusy === "reassign" ? "Reassigning..." : "Reassign operator"}</button>}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[var(--muted)]">
                    Operator assignment is not available in this request state.
                    {detail.collectionStatus === "REQUESTED" ? " Approve the request with an operator to assign one." : ""}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs leading-5 text-[var(--muted)]">
                <span className="font-semibold text-[var(--foreground)]">Operator-only steps: </span>
                Waste collection, final-fee calculation, recycling records, and completion are performed only by the assigned operator. The final fee is calculated automatically by the backend from the collected weights and saved category prices. Admins can monitor progress here but cannot perform or bypass these steps.
              </div>

              {!canApprove && !canReject && !canPickOperator && (
                <p className="rounded-lg bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)]">No admin actions are available in this request state.</p>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </AdminShell>
  );
}
