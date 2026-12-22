"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  approveAdminCollectionRequest,
  assignOperatorToRequest,
  calculateAdminCollectionFee,
  completeAdminCollectionRequest,
  getAdminCollectionRequest,
  listAdminCollectionRequests,
  listAdminOperators,
  listAdminPayments,
  processAdminCollectionItems,
  recordAdminCollectedWeights,
  reassignOperatorToRequest,
  rejectAdminCollectionRequest,
  setRequestFinalAmount,
  type AdminCollectionRequestDetail,
  type AdminCollectionRequestListData,
  type AdminFeeCalculation,
  type AdminOperator,
  type AdminPayment,
  type AdminRequestItem,
} from "@/lib/admin-api";
import { COLLECTION_STATUSES, REQUEST_PAYMENT_STATUSES, type CollectionStatus, type RequestPaymentStatus } from "@/lib/customer-api";
import { collectionStatusTone, formatAmount, formatCollectionStatus, formatDate, formatPaymentStatus, paymentStatusTone } from "@/lib/request-display";

type StatusFilter = CollectionStatus | "all";
type PaymentFilter = RequestPaymentStatus | "all";
type ActionBusy =
  | "approve"
  | "reject"
  | "assign"
  | "reassign"
  | "amount"
  | "recordWeights"
  | "processItems"
  | "calculateFee"
  | "completeRequest"
  | null;

interface WeightDraft {
  actualCollectedWeight: string;
  collectionNotes: string;
}

interface ProcessDraft {
  recyclableQuantity: string;
  nonRecyclableQuantity: string;
  processingNotes: string;
  recyclingCenterName: string;
}

interface WorkflowDrafts {
  weights: Record<string, WeightDraft>;
  processing: Record<string, ProcessDraft>;
}

const PRIMARY_BUTTON =
  "rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60";
const SECONDARY_BUTTON =
  "rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-60";

const emptyWeightDraft = (): WeightDraft => ({
  actualCollectedWeight: "",
  collectionNotes: "",
});

const emptyProcessDraft = (): ProcessDraft => ({
  recyclableQuantity: "",
  nonRecyclableQuantity: "",
  processingNotes: "",
  recyclingCenterName: "",
});

const getCategoryId = (item: AdminRequestItem): string =>
  item.wasteCategory?.id ?? "";

const parseNumber = (value: string): number => Number(value.trim());

const roundWeight = (value: number): number => Math.round(value * 1e6) / 1e6;

const isPositiveWeight = (value: number): boolean =>
  Number.isFinite(value) && value > 0 && value <= 1_000_000;

const isNonNegativeWeight = (value: number): boolean =>
  Number.isFinite(value) && value >= 0 && value <= 1_000_000;

const buildWorkflowDrafts = (
  detail: AdminCollectionRequestDetail | null,
): WorkflowDrafts => {
  const weights: Record<string, WeightDraft> = {};
  const processing: Record<string, ProcessDraft> = {};

  for (const item of detail?.items ?? []) {
    const categoryId = getCategoryId(item);

    if (!categoryId) {
      continue;
    }

    weights[categoryId] = {
      actualCollectedWeight:
        item.actualCollectedWeight !== null
          ? String(item.actualCollectedWeight)
          : "",
      collectionNotes: item.collectionNotes ?? "",
    };

    if (
      item.processingStatus === "NOT_PROCESSED" &&
      item.actualCollectedWeight !== null
    ) {
      const recyclable =
        item.recyclableQuantity !== null ? item.recyclableQuantity : 0;
      const nonRecyclable =
        item.nonRecyclableQuantity !== null
          ? item.nonRecyclableQuantity
          : roundWeight(item.actualCollectedWeight - recyclable);

      processing[categoryId] = {
        recyclableQuantity: String(recyclable),
        nonRecyclableQuantity: String(Math.max(0, nonRecyclable)),
        processingNotes: item.processingNotes ?? "",
        recyclingCenterName: item.recyclingCenterName ?? "",
      };
    }
  }

  return { weights, processing };
};

function ItemSummaryTable({ items }: { items: AdminRequestItem[] }) {
  if (items.length === 0) {
    return (
      <p className="rounded-lg bg-[var(--surface-muted)] p-3 text-sm text-[var(--muted)]">
        No itemized categories were recorded for this request.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-xs">
        <thead>
          <tr className="border-b text-left text-[var(--muted)]">
            <th className="py-2 pr-3 font-semibold">Category</th>
            <th className="py-2 pr-3 font-semibold">Requested</th>
            <th className="py-2 pr-3 font-semibold">Actual</th>
            <th className="py-2 pr-3 font-semibold">Recyclable</th>
            <th className="py-2 pr-3 font-semibold">Non-recyclable</th>
            <th className="py-2 pr-3 font-semibold">Processing</th>
            <th className="py-2 font-semibold">Notes / center</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr
              key={`${getCategoryId(item) || "category"}-${index}`}
              className="border-b align-top last:border-0"
            >
              <td className="py-2 pr-3 font-medium text-[var(--foreground)]">
                {item.wasteCategory?.name ?? "Unknown category"}
              </td>
              <td className="py-2 pr-3 text-gray-700">
                {item.quantity} {item.unit}
              </td>
              <td className="py-2 pr-3 text-gray-700">
                {item.actualCollectedWeight ?? "Ã¢â‚¬â€"}
                {item.actualCollectedWeight !== null ? ` ${item.unit}` : ""}
              </td>
              <td className="py-2 pr-3 text-gray-700">
                {item.recyclableQuantity ?? "Ã¢â‚¬â€"}
              </td>
              <td className="py-2 pr-3 text-gray-700">
                {item.nonRecyclableQuantity ?? "Ã¢â‚¬â€"}
              </td>
              <td className="py-2 pr-3 text-gray-700">
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${
                    item.processingStatus === "PROCESSED"
                      ? "bg-[#e7f3ec] text-[#1f7a55]"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {item.processingStatus === "PROCESSED"
                    ? "Processed"
                    : "Not processed"}
                </span>
                {item.processedAt && (
                  <span className="mt-1 block text-[var(--muted)]">
                    {formatDate(item.processedAt)}
                  </span>
                )}
              </td>
              <td className="py-2 text-gray-700">
                {item.processingNotes && (
                  <span className="block">
                    <span className="font-medium">Processing:</span>{" "}
                    {item.processingNotes}
                  </span>
                )}
                {item.recyclingCenterName && (
                  <span className="block">
                    <span className="font-medium">Center:</span>{" "}
                    {item.recyclingCenterName}
                  </span>
                )}
                {item.collectionNotes && (
                  <span className="block">
                    <span className="font-medium">Collection:</span>{" "}
                    {item.collectionNotes}
                  </span>
                )}
                {!item.processingNotes &&
                  !item.recyclingCenterName &&
                  !item.collectionNotes && <span>Ã¢â‚¬â€</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FeeSnapshot({ fee }: { fee: AdminFeeCalculation | null | undefined }) {
  if (!fee) {
    return null;
  }

  return (
    <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm">
      <p className="font-semibold text-blue-900">Backend fee snapshot</p>
      <p className="mt-1 text-blue-800">
        Total: <span className="font-semibold">{formatAmount(fee.totalAmount)} {fee.currency}</span>
      </p>
      <p className="mt-1 text-xs text-blue-700">
        Calculated {formatDate(fee.calculatedAt)} Ã‚Â· {fee.basis === "MANUAL" ? "manual basis" : "actual collected weight"} Ã‚Â·
        This snapshot is authoritative; the manual final amount below does not rewrite it.
      </p>

      <div className="mt-3 overflow-x-auto">
        <table className="min-w-full text-xs">
          <thead>
            <tr className="border-b border-blue-200 text-left text-blue-700">
              <th className="py-2 pr-3 font-semibold">Category</th>
              <th className="py-2 pr-3 font-semibold">Actual weight</th>
              <th className="py-2 pr-3 font-semibold">Price / unit</th>
              <th className="py-2 font-semibold">Line total</th>
            </tr>
          </thead>
          <tbody>
            {fee.lineItems.map((line, index) => (
              <tr
                key={`${line.wasteCategoryId}-${index}`}
                className="border-b border-blue-100 last:border-0"
              >
                <td className="py-2 pr-3 text-[var(--foreground)]">{line.categoryName}</td>
                <td className="py-2 pr-3 text-gray-800">
                  {line.actualCollectedWeight} {line.unit}
                </td>
                <td className="py-2 pr-3 text-gray-800">
                  {formatAmount(line.pricePerUnit)}
                </td>
                <td className="py-2 text-gray-800">
                  {formatAmount(line.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AdminRequestsPageContent() {
  const { call, session, isAdmin } = useAdminApi();
  const searchParams = useSearchParams();
  const requestedRequestId = searchParams.get("requestId");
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
  const [rejectReason, setRejectReason] = useState("");
  const [payments, setPayments] = useState<AdminPayment[] | null>(null);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentsError, setPaymentsError] = useState("");
  const [actionBusy, setActionBusy] = useState<ActionBusy>(null);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [weightDrafts, setWeightDrafts] = useState<Record<string, WeightDraft>>({});
  const [processDrafts, setProcessDrafts] = useState<Record<string, ProcessDraft>>({});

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

  const applyDetail = useCallback((next: AdminCollectionRequestDetail) => {
    setDetail(next);
    setOperatorId(next.assignedOperator?.id ?? "");
    setFinalAmount(next.finalAmount !== null ? String(next.finalAmount) : "");
    if (!next.rejectionReason) setRejectReason("");

    const drafts = buildWorkflowDrafts(next);
    setWeightDrafts(drafts.weights);
    setProcessDrafts(drafts.processing);
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    setDetailError("");
    setPayments(null);
    setPaymentsError("");
    try {
      const next = await getAdminCollectionRequest(call, id);
      applyDetail(next);
      // Best-effort: load payment records for this request (admin-only, read-only).
      setPaymentsLoading(true);
      try {
        const res = await listAdminPayments(call, { page: 1, limit: 20, search: id });
        setPayments((res.payments ?? []).filter((p) => p.collectionRequest?.id === id));
      } catch (err) {
        setPaymentsError(getApiMessage(err));
        setPayments(null);
      } finally {
        setPaymentsLoading(false);
      }
      return next;
    } catch (err) {
      setDetail(null);
      setDetailError(getApiMessage(err));
      return null;
    } finally {
      setDetailLoading(false);
    }
  }, [call, applyDetail]);

  const ensureOperators = useCallback(async () => {
    if (operators || operatorsError) return;
    try {
      // Only active operators should be selectable for assignment/reassignment.
      const res = await listAdminOperators(call, { page: 1, limit: 100, activeOnly: "true" });
      setOperators(res.operators);
    } catch (err) {
      setOperatorsError(getApiMessage(err));
    }
  }, [call, operators, operatorsError]);

  const openDetail = useCallback(async (id: string) => {
    setSelectedId(id);
    setActionError("");
    setActionSuccess("");
    await Promise.all([loadDetail(id), ensureOperators()]);
  }, [ensureOperators, loadDetail]);

  useEffect(() => {
    if (!requestedRequestId || !isAdmin) return;
    if (selectedId === requestedRequestId) return;
    const t = window.setTimeout(() => { void openDetail(requestedRequestId); }, 0);
    return () => window.clearTimeout(t);
  }, [isAdmin, openDetail, requestedRequestId, selectedId]);

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const resetFilters = () => {
    setSearchInput("");
    setSearch("");
    setCollectionStatus("all");
    setPaymentStatus("all");
    setPage(1);
  };

  const refreshAll = async (id: string) => {
    await Promise.all([refetch(), loadDetail(id)]);
  };

  const runSimpleAction = async (
    busyAction: Exclude<ActionBusy, null>,
    operation: () => Promise<unknown>,
    successMessage: string,
  ) => {
    if (!detail || actionBusy) {
      return;
    }

    setActionBusy(busyAction);
    setActionError("");
    setActionSuccess("");

    try {
      await operation();
      await refreshAll(detail.id);
      setActionSuccess(successMessage);
    } catch (err) {
      setActionError(getApiMessage(err));
    } finally {
      setActionBusy(null);
    }
  };

  const items = detail?.items ?? [];
  const canApprove = detail
    ? detail.collectionStatus === "PENDING" || detail.collectionStatus === "REQUESTED"
    : false;
  const canReject = detail
    ? (detail.collectionStatus === "PENDING" || detail.collectionStatus === "REQUESTED") &&
      detail.paymentStatus !== "PAID" &&
      detail.paymentStatus !== "PENDING"
    : false;
  const canAssign = detail
    ? detail.collectionStatus === "PENDING" || detail.collectionStatus === "ASSIGNED" || detail.collectionStatus === "APPROVED"
    : false;
  const showAssign = detail?.collectionStatus === "PENDING" || detail?.collectionStatus === "APPROVED";
  const showReassign = detail?.collectionStatus === "ASSIGNED" || detail?.collectionStatus === "IN_PROGRESS";
  const canRecordWeights = detail
    ? detail.collectionStatus === "IN_PROGRESS" ||
      detail.collectionStatus === "COLLECTED"
    : false;
  const canProcessItems = detail?.collectionStatus === "COLLECTED";
  const canCalculateFee = detail
    ? (detail.collectionStatus === "COLLECTED" ||
        detail.collectionStatus === "COMPLETED") &&
      detail.paymentStatus !== "PAID" &&
      detail.paymentStatus !== "PENDING"
    : false;
  const allItemsProcessed =
    items.length > 0 && items.every((item) => item.processingStatus === "PROCESSED");
  const canComplete = Boolean(
    detail && detail.collectionStatus === "COLLECTED" && allItemsProcessed,
  );
  const canSetFinalAmount = detail
    ? detail.collectionStatus === "COLLECTED" &&
      detail.paymentStatus !== "PAID" &&
      detail.paymentStatus !== "PENDING"
    : false;
  const recordableItems = canRecordWeights
    ? items.filter(
        (item) =>
          item.processingStatus !== "PROCESSED" && Boolean(getCategoryId(item)),
      )
    : [];
  const processableItems = canProcessItems
    ? items.filter(
        (item) =>
          item.processingStatus === "NOT_PROCESSED" && Boolean(getCategoryId(item)),
      )
    : [];

  const setWeightDraft = (categoryId: string, patch: Partial<WeightDraft>) => {
    setWeightDrafts((current) => ({
      ...current,
      [categoryId]: { ...(current[categoryId] ?? emptyWeightDraft()), ...patch },
    }));
  };

  const setProcessDraft = (categoryId: string, patch: Partial<ProcessDraft>) => {
    setProcessDrafts((current) => ({
      ...current,
      [categoryId]: { ...(current[categoryId] ?? emptyProcessDraft()), ...patch },
    }));
  };

  const handleApprove = async () => {
    if (!detail || actionBusy) return;
    const willAssign = Boolean(operatorId);
    if (!window.confirm(willAssign ? "Approve this request and assign the selected operator?" : "Approve this request?")) return;
    await runSimpleAction(
      "approve",
      () => approveAdminCollectionRequest(call, detail.id, willAssign ? { operatorId } : {}),
      willAssign ? "Request approved and operator assigned successfully." : "Request approved successfully.",
    );
  };

  const handleReject = async () => {
    if (!detail || actionBusy) return;
    const reason = rejectReason.trim();
    if (reason.length < 5) {
      setActionError("Rejection reason is required (minimum 5 characters).");
      return;
    }
    if (!window.confirm("Reject this request? This action cannot be undone.")) return;
    await runSimpleAction(
      "reject",
      () => rejectAdminCollectionRequest(call, detail.id, reason),
      "Request rejected successfully.",
    );
  };

  const handleAssign = async () => {
    if (!detail || !operatorId || actionBusy) return;
    if (!window.confirm("Assign this operator to the request?")) return;
    await runSimpleAction(
      "assign",
      () => assignOperatorToRequest(call, detail.id, operatorId),
      "Operator assigned successfully.",
    );
  };

  const handleReassign = async () => {
    if (!detail || !operatorId || actionBusy) return;
    if (!window.confirm("Reassign this request to the selected operator?")) return;
    await runSimpleAction(
      "reassign",
      () => reassignOperatorToRequest(call, detail.id, operatorId),
      "Operator reassigned successfully.",
    );
  };

  const handleFinalAmount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || actionBusy) return;

    if (!window.confirm("Calculate the final fee from recorded actual weights and saved category prices? This uses server-side pricing and ignores any manual amount.")) return;

    await runSimpleAction(
      "amount",
      () => setRequestFinalAmount(call, detail.id, Number.isFinite(Number(finalAmount)) && Number(finalAmount) > 0 ? Number(finalAmount) : 0.01),
      "Final fee calculated from recorded weights and saved category prices.",
    );
  };

  const handleRecordWeights = async () => {
    if (!detail || actionBusy) return;
    setActionError("");
    setActionSuccess("");

    const entries = recordableItems.map((item) => {
      const categoryId = getCategoryId(item);
      const draft = weightDrafts[categoryId] ?? emptyWeightDraft();

      return {
        categoryId,
        name: item.wasteCategory?.name ?? "Unknown category",
        weight: parseNumber(draft.actualCollectedWeight),
        notes: draft.collectionNotes.trim(),
      };
    });

    if (entries.length === 0) {
      setActionError("No unprocessed items are available for recording weights.");
      return;
    }

    for (const entry of entries) {
      if (!isPositiveWeight(entry.weight)) {
        setActionError(
          `Enter a valid actual collected weight for ${entry.name} (greater than 0).`,
        );
        return;
      }
    }

    await runSimpleAction(
      "recordWeights",
      () =>
        recordAdminCollectedWeights(
          call,
          detail.id,
          entries.map((entry) => ({
            wasteCategory: entry.categoryId,
            actualCollectedWeight: entry.weight,
            ...(entry.notes ? { collectionNotes: entry.notes } : {}),
          })),
        ),
      "Collected weights recorded successfully.",
    );
  };

  const handleProcessItems = async () => {
    if (!detail || actionBusy) return;
    setActionError("");
    setActionSuccess("");

    const entries = processableItems.map((item) => {
      const categoryId = getCategoryId(item);
      const draft = processDrafts[categoryId] ?? emptyProcessDraft();

      return {
        categoryId,
        name: item.wasteCategory?.name ?? "Unknown category",
        actual: item.actualCollectedWeight,
        recyclable: parseNumber(draft.recyclableQuantity),
        nonRecyclable: parseNumber(draft.nonRecyclableQuantity),
        notes: draft.processingNotes.trim(),
        center: draft.recyclingCenterName.trim(),
      };
    });

    if (entries.length === 0) {
      setActionError("All items for this request have already been processed.");
      return;
    }

    for (const entry of entries) {
      if (entry.actual === null) {
        setActionError(
          `Record a collected weight before processing ${entry.name}.`,
        );
        return;
      }

      if (
        !isNonNegativeWeight(entry.recyclable) ||
        !isNonNegativeWeight(entry.nonRecyclable)
      ) {
        setActionError(
          `Enter valid recyclable and non-recyclable quantities for ${entry.name}.`,
        );
        return;
      }

      const total = roundWeight(entry.recyclable + entry.nonRecyclable);

      if (Math.abs(total - entry.actual) > 0.0001) {
        setActionError(
          `Recyclable + non-recyclable must equal the recorded weight for ${entry.name}.`,
        );
        return;
      }
    }

    await runSimpleAction(
      "processItems",
      () =>
        processAdminCollectionItems(
          call,
          detail.id,
          entries.map((entry) => ({
            wasteCategory: entry.categoryId,
            recyclableQuantity: entry.recyclable,
            nonRecyclableQuantity: entry.nonRecyclable,
            ...(entry.notes ? { processingNotes: entry.notes } : {}),
            ...(entry.center ? { recyclingCenterName: entry.center } : {}),
          })),
        ),
      "Items processed successfully.",
    );
  };

  const handleCalculateFee = async () => {
    await runSimpleAction(
      "calculateFee",
      () => calculateAdminCollectionFee(call, detail!.id),
      "Fee calculated from recorded weights. The backend fee snapshot is authoritative.",
    );
  };

  const handleComplete = async () => {
    if (!detail || !canComplete || actionBusy) return;
    if (!window.confirm("Complete this request? All categories must be processed.")) {
      return;
    }
    await runSimpleAction(
      "completeRequest",
      () => completeAdminCollectionRequest(call, detail.id),
      "Request completed successfully.",
    );
  };

  const busy = actionBusy !== null;

  return (
    <AdminShell title="Collection requests" description="Review requests, inspect details, and use existing admin actions where allowed.">
      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_auto_auto_auto] lg:items-end">
        <form onSubmit={onSearch} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="req-search" className="mb-1 block text-sm font-medium text-gray-700">Search</label>
            <input id="req-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
              placeholder="Request number, customer name/email, or pickup details" />
          </div>
          <button type="submit" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Search</button>
          <button type="button" onClick={resetFilters} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--muted)] hover:bg-[var(--surface-muted)]">Reset</button>
        </form>
        <div>
          <label htmlFor="req-status" className="mb-1 block text-sm font-medium text-gray-700">Collection status</label>
          <select id="req-status" value={collectionStatus} onChange={(e) => { setCollectionStatus(e.target.value as StatusFilter); setPage(1); }}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
            <option value="all">All</option>
            {COLLECTION_STATUSES.map((s) => <option key={s} value={s}>{formatCollectionStatus(s)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="req-pay" className="mb-1 block text-sm font-medium text-gray-700">Payment status</label>
          <select id="req-pay" value={paymentStatus} onChange={(e) => { setPaymentStatus(e.target.value as PaymentFilter); setPage(1); }}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
            <option value="all">All</option>
            {REQUEST_PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{formatPaymentStatus(s)}</option>)}
          </select>
        </div>
        {data && !loading && !error && <div className="text-sm text-[var(--muted)]"><p>Sorted by request date (newest first)</p><p className="mt-1">{data.pagination.total} request{data.pagination.total === 1 ? "" : "s"} Ã¯Â¿Â½ Page {data.pagination.page} of {data.pagination.totalPages}</p></div>}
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
              <div className="overflow-x-auto eco-card overflow-hidden">
                <table className="min-w-full divide-y divide-[var(--border)] text-sm">
                  <thead className="bg-[var(--surface-muted)] text-left text-[var(--muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Request</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Category / requested qty / operator</th>
                      <th className="px-4 py-3 font-semibold">Pickup</th>
                      <th className="px-4 py-3 font-semibold">Amounts</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {data.collectionRequests.map((r) => (
                      <tr key={r.id} className={selectedId === r.id ? "bg-green-50/50" : ""}>
                        <td className="px-4 py-3 align-top">
                          <button type="button" onClick={() => openDetail(r.id)} className="text-left">
                            <p className="font-mono text-xs text-[var(--muted)]">{r.id}</p>
                            <p className="mt-1 text-xs text-[var(--muted)]">Created {formatDate(r.createdAt)}</p>
                          </button>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p className="font-medium text-[var(--foreground)]">{r.customer?.name ?? "Unknown"}</p>
                          <p className="text-xs text-[var(--muted)]">{r.customer?.email ?? "Ã¢â‚¬â€"}</p>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p className="font-medium text-[var(--foreground)]">{r.wasteCategory?.name ?? "Unknown category"}</p>
                          <p className="mt-1 text-xs text-[var(--muted)]">Requested: {r.quantity} {r.unit}</p>
                          <p className="mt-1 text-xs text-[var(--muted)]">Area: {r.serviceArea?.name ?? "Not specified"}{r.serviceArea?.description ? ` (${r.serviceArea.description})` : ""}</p>
                          <p className="mt-1 text-xs text-[var(--muted)]">Operator: {r.assignedOperator?.name ?? "Unassigned"}</p>
                        </td>
                        <td className="px-4 py-3 align-top text-gray-700">
                          <p className="max-w-[16rem] truncate" title={r.pickupAddress}>{r.pickupAddress}</p>
                          <p className="mt-1 text-xs text-[var(--muted)]">{formatDate(r.preferredPickupDate)} Ã¯Â¿Â½ {r.preferredPickupTime}</p>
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
                  <span className="text-sm text-[var(--muted)]">{data.pagination.page} / {data.pagination.totalPages}</span>
                  <button type="button" onClick={() => setPage((c) => c + 1)} disabled={!data.pagination.hasNext}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50">Next</button>
                </nav>
              )}
            </>
          )}
        </div>

        <aside className="eco-card p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Request details</h2>
            {selectedId && <button type="button" onClick={() => void loadDetail(selectedId)} className="text-sm font-semibold text-[var(--primary)] hover:underline">Refresh</button>}
          </div>
          {!selectedId ? (
            <p className="mt-4 text-sm text-[var(--muted)]">Select a request to view full admin details and available actions.</p>
          ) : detailLoading ? (
            <div className="mt-4"><LoadingState label="Loading request details..." /></div>
          ) : detailError ? (
            <div className="mt-4"><ErrorState message={detailError} onRetry={() => void loadDetail(selectedId)} /></div>
          ) : detail ? (
            <div className="mt-4 space-y-5">
              <div className="space-y-2 text-sm text-gray-700">
                <p><span className="font-medium text-[var(--foreground)]">Request number:</span> <span className="font-mono text-xs">{detail.id}</span></p>
                <p><span className="font-medium text-[var(--foreground)]">Customer:</span> {detail.customer?.name ?? "Unknown"} {detail.customer?.email ? `(${detail.customer.email})` : ""}</p>
                <p><span className="font-medium text-[var(--foreground)]">Primary category:</span> {detail.wasteCategory?.name ?? "Unknown"}</p>
                <p><span className="font-medium text-[var(--foreground)]">Service area:</span> {detail.serviceArea?.name ?? "Not specified"}{detail.serviceArea?.description ? ` (${detail.serviceArea.description})` : ""}</p>
                <p><span className="font-medium text-[var(--foreground)]">Assigned operator:</span> {detail.assignedOperator ? `${detail.assignedOperator.name} (${detail.assignedOperator.email})` : "Unassigned"}</p>
                <p><span className="font-medium text-[var(--foreground)]">Pickup address:</span> {detail.pickupAddress}</p>
                <p><span className="font-medium text-[var(--foreground)]">Preferred time:</span> {formatDate(detail.preferredPickupDate)} Ã¢â‚¬Â¢ {detail.preferredPickupTime}</p>
                <p><span className="font-medium text-[var(--foreground)]">Requested quantity (legacy total):</span> {detail.quantity} {detail.unit}</p>
                <p><span className="font-medium text-[var(--foreground)]">Estimated / Final:</span> {formatAmount(detail.estimatedAmount)} / {formatAmount(detail.finalAmount)}</p>
                <p><span className="font-medium text-[var(--foreground)]">Created:</span> {formatDate(detail.createdAt)}</p>
                <p><span className="font-medium text-[var(--foreground)]">Reviewed:</span> {detail.reviewedAt ? formatDate(detail.reviewedAt) : "Not reviewed"}</p>
                <p><span className="font-medium text-[var(--foreground)]">Actual waste recorded:</span> {detail.actualWasteRecordedAt ? formatDate(detail.actualWasteRecordedAt) : "Not recorded"}</p>
                {detail.collectionProofImageUrl && (
                  <p><span className="font-medium text-[var(--foreground)]">Collection proof:</span> <a href={detail.collectionProofImageUrl} target="_blank" rel="noreferrer" className="font-medium text-[var(--primary)] hover:underline">View proof</a></p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <StatusBadge label={formatCollectionStatus(detail.collectionStatus)} tone={collectionStatusTone(detail.collectionStatus)} />
                  <StatusBadge label={`Payment: ${formatPaymentStatus(detail.paymentStatus)}`} tone={paymentStatusTone(detail.paymentStatus)} />
                </div>
              </div>

              <div className="rounded-xl bg-[var(--surface-muted)] p-4 text-sm">
                <p className="font-medium text-[var(--foreground)]">Waste details</p>
                <p className="mt-2 whitespace-pre-wrap text-gray-700">{detail.wasteDetails}</p>
                {detail.additionalNotes && <><p className="mt-3 font-medium text-[var(--foreground)]">Additional notes</p><p className="mt-2 whitespace-pre-wrap text-gray-700">{detail.additionalNotes}</p></>}
              </div>

              <div>
                <p className="text-sm font-semibold text-[var(--foreground)]">Requested categories & processing</p>
                <div className="mt-2">
                  <ItemSummaryTable items={items} />
                </div>
              </div>

              <FeeSnapshot fee={detail.feeCalculation} />

              <div className="rounded-xl border border-[var(--border)] bg-white p-4 text-sm">
                <p className="font-semibold text-[var(--foreground)]">Payment records (read-only)</p>
                {paymentsLoading ? (
                  <p className="mt-2 text-[var(--muted)]">Loading payment records...</p>
                ) : paymentsError ? (
                  <p className="mt-2 text-red-700">{paymentsError}</p>
                ) : !payments || payments.length === 0 ? (
                  <p className="mt-2 text-[var(--muted)]">No payment record found for this request.</p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {payments.map((pmt) => (
                      <div key={pmt.id} className="rounded-lg bg-[var(--surface-muted)] p-3">
                        <p><span className="font-medium text-[var(--foreground)]">Payment ID:</span> <span className="font-mono text-xs">{pmt.id}</span></p>
                        <p className="mt-1"><span className="font-medium text-[var(--foreground)]">Status:</span> {pmt.paymentStatus}</p>
                        <p className="mt-1"><span className="font-medium text-[var(--foreground)]">Amount:</span> {formatAmount(pmt.amount)} {pmt.currency}</p>
                        <p className="mt-1"><span className="font-medium text-[var(--foreground)]">Paid at:</span> {pmt.paidAt ? formatDate(pmt.paidAt) : "-"}</p>
                        <p className="mt-1"><span className="font-medium text-[var(--foreground)]">Created:</span> {formatDate(pmt.createdAt)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-white p-4 text-sm">
                <p className="font-semibold text-[var(--foreground)]">Request timeline (available records)</p>
                <ul className="mt-2 space-y-1 text-gray-700">
                  <li><span className="font-medium text-[var(--foreground)]">Created:</span> {formatDate(detail.createdAt)}</li>
                  <li><span className="font-medium text-[var(--foreground)]">Reviewed:</span> {detail.reviewedAt ? formatDate(detail.reviewedAt) : "Not reviewed"}</li>
                  <li><span className="font-medium text-[var(--foreground)]">Scheduled:</span> {detail.scheduledAt ? formatDate(detail.scheduledAt) : "Not scheduled"}</li>
                  <li><span className="font-medium text-[var(--foreground)]">Confirmed pickup:</span> {detail.confirmedPickupDate ? formatDate(detail.confirmedPickupDate) + " / " + (detail.confirmedPickupTime || "-") : "Not confirmed"}</li>
                  <li><span className="font-medium text-[var(--foreground)]">Collected/recorded:</span> {detail.actualWasteRecordedAt ? formatDate(detail.actualWasteRecordedAt) : "Not recorded"}</li>
                  <li><span className="font-medium text-[var(--foreground)]">Fee calculated:</span> {detail.feeCalculation?.calculatedAt ? formatDate(detail.feeCalculation.calculatedAt) : "Not calculated"}</li>
                  <li><span className="font-medium text-[var(--foreground)]">Payment:</span> {formatPaymentStatus(detail.paymentStatus)}</li>
                  <li><span className="font-medium text-[var(--foreground)]">Updated:</span> {formatDate(detail.updatedAt)}</li>
                </ul>
              </div>

              {actionSuccess && <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{actionSuccess}</div>}
              {actionError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{actionError}</div>}

              <div className="space-y-4 border-t border-[var(--border)] pt-4">
                <div>
                  <p className="text-sm font-semibold text-[var(--foreground)]">Collection workflow (backend-enforced)</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    The backend re-checks status and ownership for every action. These controls only show
                    what is currently allowed; they never bypass backend rules.
                  </p>
                </div>

                {canRecordWeights && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleRecordWeights();
                    }}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4"
                  >
                    <p className="text-sm font-semibold text-[var(--foreground)]">Record collected weights</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Available for in-progress/collected requests. Already processed categories are excluded.
                    </p>
                    {recordableItems.length === 0 ? (
                      <p className="mt-3 text-sm text-[var(--muted)]">All categories have already been processed.</p>
                    ) : (
                      <div className="mt-3 space-y-3">
                        {recordableItems.map((item) => {
                          const categoryId = getCategoryId(item);
                          const draft = weightDrafts[categoryId] ?? emptyWeightDraft();

                          return (
                            <div key={categoryId} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                              <div>
                                <label
                                  htmlFor={`admin-weight-${detail.id}-${categoryId}`}
                                  className="mb-1 block text-xs font-medium text-gray-700"
                                >
                                  {item.wasteCategory?.name ?? "Unknown category"} Ã¢â‚¬â€ actual weight
                                </label>
                                <input
                                  id={`admin-weight-${detail.id}-${categoryId}`}
                                  type="number"
                                  min="0.01"
                                  step="any"
                                  value={draft.actualCollectedWeight}
                                  onChange={(e) =>
                                    setWeightDraft(categoryId, {
                                      actualCollectedWeight: e.target.value,
                                    })
                                  }
                                  disabled={busy}
                                  placeholder="0"
                                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-[var(--foreground)] disabled:bg-gray-100"
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor={`admin-weight-notes-${detail.id}-${categoryId}`}
                                  className="mb-1 block text-xs font-medium text-gray-700"
                                >
                                  Collection notes (optional)
                                </label>
                                <input
                                  id={`admin-weight-notes-${detail.id}-${categoryId}`}
                                  type="text"
                                  maxLength={1000}
                                  value={draft.collectionNotes}
                                  onChange={(e) =>
                                    setWeightDraft(categoryId, {
                                      collectionNotes: e.target.value,
                                    })
                                  }
                                  disabled={busy}
                                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-[var(--foreground)] disabled:bg-gray-100"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={busy || recordableItems.length === 0}
                      className={`mt-4 ${PRIMARY_BUTTON}`}
                    >
                      {actionBusy === "recordWeights" ? "Recording weights..." : "Record collected weights"}
                    </button>
                  </form>
                )}

                {canProcessItems && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleProcessItems();
                    }}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4"
                  >
                    <p className="text-sm font-semibold text-[var(--foreground)]">Process items</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Only collected requests. Recyclable + non-recyclable must equal each recorded actual
                      weight. Defaults use the remaining recorded weight when values are missing.
                    </p>
                    {processableItems.length === 0 ? (
                      <p className="mt-3 text-sm text-[var(--muted)]">All categories have already been processed.</p>
                    ) : (
                      <div className="mt-3 space-y-4">
                        {processableItems.map((item) => {
                          const categoryId = getCategoryId(item);
                          const draft = processDrafts[categoryId] ?? emptyProcessDraft();
                          const weightRecorded = item.actualCollectedWeight !== null;

                          return (
                            <div key={categoryId} className="rounded-lg border border-[var(--border)] bg-white p-3">
                              <p className="text-xs font-semibold text-[var(--foreground)]">
                                {item.wasteCategory?.name ?? "Unknown category"}
                                <span className="ml-2 font-normal text-[var(--muted)]">
                                  recorded: {weightRecorded ? `${item.actualCollectedWeight} ${item.unit}` : "not recorded"}
                                </span>
                              </p>
                              {!weightRecorded && (
                                <p className="mt-1 text-xs text-amber-700">
                                  Record a collected weight before processing this category.
                                </p>
                              )}
                              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                <div>
                                  <label
                                    htmlFor={`admin-recyclable-${detail.id}-${categoryId}`}
                                    className="mb-1 block text-xs font-medium text-gray-700"
                                  >
                                    Recyclable quantity
                                  </label>
                                  <input
                                    id={`admin-recyclable-${detail.id}-${categoryId}`}
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={draft.recyclableQuantity}
                                    onChange={(e) =>
                                      setProcessDraft(categoryId, {
                                        recyclableQuantity: e.target.value,
                                      })
                                    }
                                    disabled={busy || !weightRecorded}
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-[var(--foreground)] disabled:bg-gray-100"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`admin-non-recyclable-${detail.id}-${categoryId}`}
                                    className="mb-1 block text-xs font-medium text-gray-700"
                                  >
                                    Non-recyclable quantity
                                  </label>
                                  <input
                                    id={`admin-non-recyclable-${detail.id}-${categoryId}`}
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={draft.nonRecyclableQuantity}
                                    onChange={(e) =>
                                      setProcessDraft(categoryId, {
                                        nonRecyclableQuantity: e.target.value,
                                      })
                                    }
                                    disabled={busy || !weightRecorded}
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-[var(--foreground)] disabled:bg-gray-100"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`admin-processing-notes-${detail.id}-${categoryId}`}
                                    className="mb-1 block text-xs font-medium text-gray-700"
                                  >
                                    Processing notes (optional)
                                  </label>
                                  <input
                                    id={`admin-processing-notes-${detail.id}-${categoryId}`}
                                    type="text"
                                    maxLength={1000}
                                    value={draft.processingNotes}
                                    onChange={(e) =>
                                      setProcessDraft(categoryId, {
                                        processingNotes: e.target.value,
                                      })
                                    }
                                    disabled={busy || !weightRecorded}
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-[var(--foreground)] disabled:bg-gray-100"
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`admin-center-${detail.id}-${categoryId}`}
                                    className="mb-1 block text-xs font-medium text-gray-700"
                                  >
                                    Recycling center (optional)
                                  </label>
                                  <input
                                    id={`admin-center-${detail.id}-${categoryId}`}
                                    type="text"
                                    maxLength={200}
                                    value={draft.recyclingCenterName}
                                    onChange={(e) =>
                                      setProcessDraft(categoryId, {
                                        recyclingCenterName: e.target.value,
                                      })
                                    }
                                    disabled={busy || !weightRecorded}
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-[var(--foreground)] disabled:bg-gray-100"
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={busy || processableItems.length === 0}
                      className={`mt-4 ${PRIMARY_BUTTON}`}
                    >
                      {actionBusy === "processItems" ? "Processing items..." : "Process items"}
                    </button>
                  </form>
                )}

                {canCalculateFee && (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                    <p className="text-sm font-semibold text-[var(--foreground)]">Calculate fee</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Available after collection and before payment starts. Requires a recorded actual
                      weight and configured price for every category.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleCalculateFee()}
                      disabled={busy}
                      className={`mt-3 ${SECONDARY_BUTTON}`}
                    >
                      {actionBusy === "calculateFee" ? "Calculating fee..." : "Calculate fee"}
                    </button>
                  </div>
                )}

                {canComplete && (
                  <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                    <p className="text-sm font-semibold text-green-900">Complete request</p>
                    <p className="mt-1 text-xs text-green-800">
                      Available only when the status is COLLECTED and all categories are processed.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleComplete()}
                      disabled={busy}
                      className={`mt-3 ${PRIMARY_BUTTON}`}
                    >
                      {actionBusy === "completeRequest" ? "Completing..." : "Complete request"}
                    </button>
                  </div>
                )}

                {!canRecordWeights && !canProcessItems && !canCalculateFee && !canComplete && (
                  <p className="rounded-lg bg-[var(--surface-muted)] p-3 text-xs text-[var(--muted)]">
                    No collection workflow action is available in this request state.
                  </p>
                )}
              </div>

              <div className="space-y-4 border-t border-[var(--border)] pt-4">
                <div>
                  <p className="text-sm font-semibold text-[var(--foreground)]">Review, assignment, and reassignment</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Backend enforces workflow rules. Approve/reject is only for pending/requested requests. Assignment is allowed for pending/approved requests; reassignment is only for assigned requests and only to an active operator.
                  </p>

                  {canApprove && (
                    <div className="mt-3 rounded-xl border border-green-200 bg-green-50 p-4">
                      <p className="text-sm font-semibold text-green-900">Approve request</p>
                      <p className="mt-1 text-xs text-green-800">Optionally select an active operator below to approve and assign in one step.</p>
                      <button type="button" onClick={() => void handleApprove()} disabled={busy}
                        className={`mt-3 ${PRIMARY_BUTTON}`}>
                        {actionBusy === "approve" ? "Approving..." : (operatorId ? "Approve and assign" : "Approve request")}
                      </button>
                    </div>
                  )}

                  {canReject && (
                    <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-4">
                      <p className="text-sm font-semibold text-red-900">Reject request</p>
                      <p className="mt-1 text-xs text-red-800">A rejection reason is required. Rejection is blocked after collection/payment by backend rules.</p>
                      <label htmlFor="admin-reject-reason" className="mt-3 mb-1 block text-xs font-medium text-red-900">Rejection reason</label>
                      <textarea id="admin-reject-reason" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={3} maxLength={1000} disabled={busy}
                        className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100 disabled:bg-[var(--surface-muted)]"
                        placeholder="Explain why this request is being rejected..." />
                      <button type="button" onClick={() => void handleReject()} disabled={busy || rejectReason.trim().length < 5}
                        className="mt-3 rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60">
                        {actionBusy === "reject" ? "Rejecting..." : "Reject request"}
                      </button>
                    </div>
                  )}

                  <div className="mt-4">
                    <label htmlFor="admin-operator-select" className="mb-1 block text-sm font-medium text-gray-700">Active operator</label>
                    {operatorsError ? <p className="mt-2 text-sm text-red-600">{operatorsError}</p> : (
                      <select id="admin-operator-select" value={operatorId} onChange={(e) => setOperatorId(e.target.value)} disabled={(!canAssign && !canApprove) || busy}
                        className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[var(--foreground)] disabled:bg-[var(--surface-muted)]">
                        <option value="">Select operator</option>
                        {(operators ?? []).map((op) => <option key={op.id} value={op.id}>{op.name} ({op.email})</option>)}
                      </select>
                    )}
                    {!operatorsError && (operators?.length ?? 0) === 0 && <p className="mt-2 text-xs text-[var(--muted)]">No active operators available.</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {showAssign && <button type="button" onClick={() => void handleAssign()} disabled={!operatorId || busy}
                        className={PRIMARY_BUTTON}>{actionBusy === "assign" ? "Assigning..." : "Assign operator"}</button>}
                      {showReassign && <button type="button" onClick={() => void handleReassign()} disabled={!operatorId || busy}
                        className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60">{actionBusy === "reassign" ? "Reassigning..." : "Reassign operator"}</button>}
                      {!canAssign && !canApprove && <p className="text-xs text-[var(--muted)]">Assignment/reassignment is not available in this request state.</p>}
                    </div>
                  </div>
                </div>

                <form onSubmit={handleFinalAmount} className="border-t border-[var(--border)] pt-4">
                  <p className="text-sm font-semibold text-[var(--foreground)]">Calculate final fee (server-calculated)</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Uses actual collected weights and saved category price snapshots. Any manual amount is
                    ignored by the backend to prevent arbitrary pricing; the fee snapshot and payable amount
                    stay in sync.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <input type="number" min="0" step="0.01" value={finalAmount} onChange={(e) => setFinalAmount(e.target.value)} disabled={!canSetFinalAmount || busy}
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[var(--foreground)] disabled:bg-[var(--surface-muted)]" placeholder="Calculated from weights" readOnly />
                    <button type="submit" disabled={!canSetFinalAmount || busy}
                      className={SECONDARY_BUTTON}>{actionBusy === "amount" ? "Calculating..." : "Calculate"}</button>
                  </div>
                  {!canSetFinalAmount && <p className="mt-2 text-xs text-[var(--muted)]">Fee calculation is available only for a collected, unpaid request with recorded weights and category prices.</p>}
                </form>
              </div>
            </div>
          ) : null}
        </aside>
      </div>
    </AdminShell>
  );
}

export default function AdminRequestsPage() {
  return (
    <Suspense fallback={<AdminShell title="Collection requests" description="Review, filter, and inspect collection requests across the platform."><LoadingState label="Loading requests..." /></AdminShell>}>
      <AdminRequestsPageContent />
    </Suspense>
  );
}