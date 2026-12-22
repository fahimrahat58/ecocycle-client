"use client";

import { useCallback, useMemo, useState, type ChangeEvent } from "react";
import Link from "next/link";
import OperatorShell from "@/components/operator/operator-shell";
import { ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  calculateOperatorAssignmentFee,
  completeOperatorAssignment,
  getOperatorAssignment,
  processOperatorRequestItems,
  recordOperatorCollectedWeights,
  scheduleOperatorAssignment,
  updateOperatorAssignmentStatus,
  type OperatorAssignment,
  type OperatorUpdatableStatus,
} from "@/lib/operator-api";
import { uploadFile, UPLOAD_ACCEPTED_TYPES, UPLOAD_MAX_BYTES } from "@/lib/upload-api";
import {
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
  formatDate,
  formatPaymentStatus,
  paymentStatusTone,
} from "@/lib/request-display";

interface RequestDetailsProps {
  requestId: string;
}

type ActionConfig = {
  label: string;
  loadingLabel: string;
  nextStatus: OperatorUpdatableStatus;
  confirmMessage?: string;
};

type WeightDraft = {
  actualCollectedWeight: string;
  collectionNotes: string;
};

type ProcessingDraft = {
  recyclableQuantity: string;
  nonRecyclableQuantity: string;
  processingNotes: string;
  recyclingCenterName: string;
};

type RequestItem = NonNullable<OperatorAssignment["items"]>[number];

const ACCEPTED_UPLOAD_ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

function getActionConfig(status: OperatorAssignment["collectionStatus"]): ActionConfig | null {
  if (status === "SCHEDULED") {
    return { label: "Start collection", loadingLabel: "Starting...", nextStatus: "IN_PROGRESS" };
  }
  if (status === "ASSIGNED") {
    return { label: "Start collection", loadingLabel: "Starting...", nextStatus: "IN_PROGRESS" };
  }
  if (status === "IN_PROGRESS") {
    return {
      label: "Mark as collected",
      loadingLabel: "Marking as collected...",
      nextStatus: "COLLECTED",
      confirmMessage:
        "Mark this request as collected? Only do this after the waste has been physically collected.",
    };
  }
  return null;
}

function getCategoryId(item: RequestItem): string {
  return item.wasteCategory?.id ?? "";
}

function getCategoryLabel(item: RequestItem): string {
  return item.wasteCategory?.name ?? "Unknown category";
}

function formatWeight(value: number | null, unit: string): string {
  return value === null ? "-" : `${formatAmount(value)} ${unit}`;
}

function buildWeightDrafts(request: OperatorAssignment | null): Record<string, WeightDraft> {
  const drafts: Record<string, WeightDraft> = {};
  if (!request) return drafts;
  for (const item of request.items ?? []) {
    const categoryId = getCategoryId(item);
    if (!categoryId) continue;
    drafts[categoryId] = {
      actualCollectedWeight:
        item.actualCollectedWeight !== null ? String(item.actualCollectedWeight) : "",
      collectionNotes: item.collectionNotes ?? "",
    };
  }
  return drafts;
}

function buildProcessingDrafts(request: OperatorAssignment | null): Record<string, ProcessingDraft> {
  const drafts: Record<string, ProcessingDraft> = {};
  if (!request) return drafts;
  for (const item of request.items ?? []) {
    const categoryId = getCategoryId(item);
    if (!categoryId) continue;
    drafts[categoryId] = {
      recyclableQuantity: item.recyclableQuantity !== null ? String(item.recyclableQuantity) : "",
      nonRecyclableQuantity: item.nonRecyclableQuantity !== null ? String(item.nonRecyclableQuantity) : "",
      processingNotes: item.processingNotes ?? "",
      recyclingCenterName: item.recyclingCenterName ?? "",
    };
  }
  return drafts;
}

function getWeightDraft(drafts: Record<string, WeightDraft>, item: RequestItem): WeightDraft {
  const categoryId = getCategoryId(item);
  return drafts[categoryId] ?? {
    actualCollectedWeight: item.actualCollectedWeight !== null ? String(item.actualCollectedWeight) : "",
    collectionNotes: item.collectionNotes ?? "",
  };
}

function getProcessingDraft(drafts: Record<string, ProcessingDraft>, item: RequestItem): ProcessingDraft {
  const categoryId = getCategoryId(item);
  return drafts[categoryId] ?? {
    recyclableQuantity: item.recyclableQuantity !== null ? String(item.recyclableQuantity) : "",
    nonRecyclableQuantity: item.nonRecyclableQuantity !== null ? String(item.nonRecyclableQuantity) : "",
    processingNotes: item.processingNotes ?? "",
    recyclingCenterName: item.recyclingCenterName ?? "",
  };
}

function toDateInputValue(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read this file."));
        return;
      }
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read this file."));
    reader.readAsDataURL(file);
  });
}

export default function OperatorRequestDetails({ requestId }: RequestDetailsProps) {
  const { call, session, isOperator } = useOperatorApi();
  const [updating, setUpdating] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [recordingWeights, setRecordingWeights] = useState(false);
  const [processingItems, setProcessingItems] = useState(false);
  const [calculatingFee, setCalculatingFee] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);

  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");
  const [scheduleNotes, setScheduleNotes] = useState("");
  const [scheduleTouched, setScheduleTouched] = useState(false);

  const [collectionDate, setCollectionDate] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofUrl, setProofUrl] = useState<string | null>(null);

  const [draftState, setDraftState] = useState<{ requestId: string; drafts: Record<string, WeightDraft> }>({
    requestId: "",
    drafts: {},
  });
  const [processingDraftState, setProcessingDraftState] = useState<{ requestId: string; drafts: Record<string, ProcessingDraft> }>({
    requestId: "",
    drafts: {},
  });

  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const loadRequest = useCallback(
    async () => getOperatorAssignment(call, requestId),
    [call, requestId],
  );

  const { state, refetch } = useCustomerResource<OperatorAssignment>(
    `operator-request:${session?.user?.id ?? "anonymous"}:${requestId}`,
    loadRequest,
    isOperator,
  );
  const request = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const weightDrafts =
    draftState.requestId === (request?.id ?? "")
      ? draftState.drafts
      : buildWeightDrafts(request);

  const processingDrafts =
    processingDraftState.requestId === (request?.id ?? "")
      ? processingDraftState.drafts
      : buildProcessingDrafts(request);

  const busy = updating || scheduling || recordingWeights || processingItems || calculatingFee || completing || uploadingProof;
  const items = request?.items ?? [];

  const canSchedule = request
    ? ["ASSIGNED", "APPROVED", "SCHEDULED"].includes(request.collectionStatus)
    : false;

  const canRecordWeights = request
    ? ["SCHEDULED", "IN_PROGRESS", "COLLECTED"].includes(request.collectionStatus)
    : false;

  const recordableItems = canRecordWeights
    ? items.filter((item) => item.processingStatus !== "PROCESSED" && Boolean(getCategoryId(item)))
    : [];

  const amountDue = useMemo(() => {
    if (!request) return 0;
    if (typeof request.finalAmount === "number") return request.finalAmount;
    if (typeof request.feeCalculation?.totalAmount === "number") return request.feeCalculation.totalAmount;
    return 0;
  }, [request]);

  const isPaid = request?.paymentStatus === "PAID";
  const paymentDue = amountDue > 0 && !isPaid;
  const feeRecorded =
    typeof request?.finalAmount === "number" ||
    typeof request?.feeCalculation?.totalAmount === "number";
  const canCalculateFee =
    !!request &&
    request.collectionStatus === "COLLECTED" &&
    !feeRecorded &&
    request.paymentStatus !== "PAID" &&
    request.paymentStatus !== "PENDING";
  const canProcess =
    !!request &&
    isPaid &&
    ["PAID", "COLLECTED", "AWAITING_PAYMENT", "COMPLETED"].includes(request.collectionStatus);

  const processableItems = canProcess
    ? items.filter((item) => item.processingStatus !== "PROCESSED" && Boolean(getCategoryId(item)))
    : [];

  const allProcessed = items.length > 0 && items.every((item) => item.processingStatus === "PROCESSED");

  const effectiveScheduleDate = scheduleTouched
    ? scheduleDate
    : (scheduleDate || toDateInputValue(request?.confirmedPickupDate) || toDateInputValue(request?.preferredPickupDate));
  const effectiveScheduleTime = scheduleTouched
    ? scheduleTime
    : (scheduleTime || request?.confirmedPickupTime || request?.preferredPickupTime || "");

  const setWeightDraft = (categoryId: string, patch: Partial<WeightDraft>) => {
    setDraftState((current) => {
      const base = current.requestId === (request?.id ?? "") ? current.drafts : buildWeightDrafts(request);
      return {
        requestId: request?.id ?? "",
        drafts: {
          ...base,
          [categoryId]: { ...(base[categoryId] ?? { actualCollectedWeight: "", collectionNotes: "" }), ...patch },
        },
      };
    });
  };

  const setProcessingDraft = (categoryId: string, patch: Partial<ProcessingDraft>) => {
    setProcessingDraftState((current) => {
      const base = current.requestId === (request?.id ?? "") ? current.drafts : buildProcessingDrafts(request);
      return {
        requestId: request?.id ?? "",
        drafts: {
          ...base,
          [categoryId]: {
            ...(base[categoryId] ?? { recyclableQuantity: "", nonRecyclableQuantity: "", processingNotes: "", recyclingCenterName: "" }),
            ...patch,
          },
        },
      };
    });
  };

  const handleStatusUpdate = async (action: ActionConfig) => {
    if (busy) return;
    if (action.confirmMessage && !window.confirm(action.confirmMessage)) return;

    setUpdating(true);
    setActionError("");
    setActionSuccess("");
    try {
      await updateOperatorAssignmentStatus(call, requestId, action.nextStatus);
      await refetch();
      setActionSuccess(
        action.nextStatus === "IN_PROGRESS"
          ? "Collection started. The request is now in progress."
          : "Collection marked as collected.",
      );
    } catch (caught) {
      setActionError(getApiMessage(caught));
      try { await refetch(); } catch { /* keep original error */ }
    } finally {
      setUpdating(false);
    }
  };

  const handleSchedule = async () => {
    if (!request || busy) return;
    const confirmedPickupDate = effectiveScheduleDate;
    const confirmedPickupTime = effectiveScheduleTime.trim();
    if (!confirmedPickupDate) { setActionError("Select a confirmed pickup date."); return; }
    if (!/^[0-2]\d:[0-5]\d$/.test(confirmedPickupTime)) { setActionError("Enter a confirmed pickup time in HH:mm format."); return; }

    setScheduling(true);
    setActionError("");
    setActionSuccess("");
    try {
      await scheduleOperatorAssignment(call, requestId, {
        confirmedPickupDate,
        confirmedPickupTime,
        ...(scheduleNotes.trim() ? { notes: scheduleNotes.trim() } : {}),
      });
      await refetch();
      setActionSuccess("Pickup schedule saved.");
      setScheduleNotes("");
    } catch (caught) {
      setActionError(getApiMessage(caught));
      try { await refetch(); } catch { /* keep original error */ }
    } finally {
      setScheduling(false);
    }
  };

  const handleProofFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    setProofFile(selected);
    setActionError("");
    setActionSuccess("");
  };

  const handleUploadProof = async () => {
    if (!proofFile || busy) return;
    if (!UPLOAD_ACCEPTED_TYPES.includes(proofFile.type as (typeof UPLOAD_ACCEPTED_TYPES)[number])) {
      setActionError("Proof image/document must be JPEG, PNG, WebP, or PDF.");
      return;
    }
    if (proofFile.size > UPLOAD_MAX_BYTES) {
      setActionError("Proof file must be 5 MiB or smaller.");
      return;
    }

    setUploadingProof(true);
    setActionError("");
    setActionSuccess("");
    try {
      const contentBase64 = await readFileAsBase64(proofFile);
      const upload = await uploadFile(call, {
        fileName: proofFile.name,
        mimeType: proofFile.type,
        contentBase64,
        relatedRequestId: requestId,
      });
      setProofUrl(upload.url);
      setActionSuccess("Collection proof uploaded. Save collected weights to attach it to this request.");
    } catch (caught) {
      setActionError(getApiMessage(caught, "Could not upload proof image."));
    } finally {
      setUploadingProof(false);
    }
  };

  const handleRecordWeights = async () => {
    if (!request || busy) return;
    setActionError("");
    setActionSuccess("");

    const entries = recordableItems.map((item) => {
      const categoryId = getCategoryId(item);
      const draft = getWeightDraft(weightDrafts, item);
      const raw = draft.actualCollectedWeight.trim();
      const weight = raw === "" ? NaN : Number(raw);
      return {
        categoryId,
        name: getCategoryLabel(item),
        weight,
        raw,
        notes: draft.collectionNotes.trim(),
      };
    });

    if (entries.length === 0) {
      setActionError("No editable categories are available for collected-weight recording.");
      return;
    }

    const invalidEntry = entries.find((entry) => !entry.categoryId || !Number.isFinite(entry.weight) || entry.weight <= 0);
    if (invalidEntry) {
      setActionError(`Enter a valid collected weight greater than 0 for ${invalidEntry.name}.`);
      return;
    }

    if (collectionDate && Number.isNaN(new Date(collectionDate).getTime())) {
      setActionError("Collection date is invalid.");
      return;
    }

    setRecordingWeights(true);
    try {
      await recordOperatorCollectedWeights(call, requestId, {
        items: entries.map((entry) => ({
          wasteCategory: entry.categoryId,
          actualCollectedWeight: entry.weight,
          ...(entry.notes ? { collectionNotes: entry.notes } : {}),
        })),
        ...(collectionDate ? { actualWasteRecordedAt: new Date(collectionDate).toISOString() } : {}),
        ...(proofUrl ? { collectionProofImageUrl: proofUrl } : {}),
        markCollected: request.collectionStatus === "IN_PROGRESS" || request.collectionStatus === "SCHEDULED" ? true : undefined,
      });
      await refetch();
      setActionSuccess("Collected weights saved.");
      setProofFile(null);
    } catch (caught) {
      setActionError(getApiMessage(caught));
      try { await refetch(); } catch { /* keep original error */ }
    } finally {
      setRecordingWeights(false);
    }
  };

  const handleProcessItems = async () => {
    if (!request || busy) return;
    setActionError("");
    setActionSuccess("");

    if (!isPaid) {
      setActionError("Payment must be completed before recording recycling/processing results.");
      return;
    }

    const entries = processableItems.map((item) => {
      const categoryId = getCategoryId(item);
      const draft = getProcessingDraft(processingDrafts, item);
      const recyclable = Number(draft.recyclableQuantity.trim());
      const nonRecyclable = Number(draft.nonRecyclableQuantity.trim());
      return {
        categoryId,
        name: getCategoryLabel(item),
        recyclable,
        nonRecyclable,
        notes: draft.processingNotes.trim(),
        recyclingCenterName: draft.recyclingCenterName.trim(),
        actual: item.actualCollectedWeight,
      };
    });

    if (entries.length === 0) {
      setActionError("No categories are available for processing.");
      return;
    }

    for (const entry of entries) {
      if (!entry.categoryId) { setActionError("A category is missing. Refresh and try again."); return; }
      if (!Number.isFinite(entry.recyclable) || entry.recyclable < 0) {
        setActionError(`Enter a valid recyclable weight for ${entry.name}.`); return;
      }
      if (!Number.isFinite(entry.nonRecyclable) || entry.nonRecyclable < 0) {
        setActionError(`Enter a valid non-recyclable weight for ${entry.name}.`); return;
      }
      if (entry.recyclable + entry.nonRecyclable <= 0) {
        setActionError(`Recyclable + non-recyclable must be greater than 0 for ${entry.name}.`); return;
      }
      if (typeof entry.actual === "number" && Math.abs((entry.recyclable + entry.nonRecyclable) - entry.actual) > 0.0001) {
        setActionError(
          `For ${entry.name}, recyclable + non-recyclable must equal the actual collected weight (${formatAmount(entry.actual)}).`,
        );
        return;
      }
    }

    const confirmed = window.confirm("Submit recycling processing results? Processed categories cannot be edited.");
    if (!confirmed) return;

    setProcessingItems(true);
    try {
      await processOperatorRequestItems(
        call,
        requestId,
        entries.map((entry) => ({
          wasteCategory: entry.categoryId,
          recyclableQuantity: entry.recyclable,
          nonRecyclableQuantity: entry.nonRecyclable,
          ...(entry.notes ? { processingNotes: entry.notes } : {}),
          ...(entry.recyclingCenterName ? { recyclingCenterName: entry.recyclingCenterName } : {}),
        })),
      );
      await refetch();
      setActionSuccess("Recycling processing results saved.");
    } catch (caught) {
      setActionError(getApiMessage(caught));
      try { await refetch(); } catch { /* keep original error */ }
    } finally {
      setProcessingItems(false);
    }
  };

  const handleCalculateFee = async () => {
    if (!request || busy) return;
    setCalculatingFee(true);
    setActionError("");
    setActionSuccess("");
    try {
      await calculateOperatorAssignmentFee(call, requestId);
      await refetch();
      setActionSuccess("Final fee confirmed. The customer has been notified to pay.");
    } catch (caught) {
      setActionError(getApiMessage(caught));
      try { await refetch(); } catch { /* keep original error */ }
    } finally {
      setCalculatingFee(false);
    }
  };

  const handleComplete = async () => {
    if (!request || busy) return;
    if (!window.confirm("Mark this request as completed? All categories must already be processed.")) return;
    setCompleting(true);
    setActionError("");
    setActionSuccess("");
    try {
      await completeOperatorAssignment(call, requestId);
      await refetch();
      setActionSuccess("Collection request completed.");
    } catch (caught) {
      setActionError(getApiMessage(caught));
      try { await refetch(); } catch { /* keep original error */ }
    } finally {
      setCompleting(false);
    }
  };

  const action = request ? getActionConfig(request.collectionStatus) : null;

  return (
    <OperatorShell
      title="Assignment details"
      description="Review pickup details and complete the operator workflow for this assigned request."
      actions={
        <Link
          href="/operator/requests"
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
        >
          Back to assignments
        </Link>
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : loading ? (
        <LoadingState label="Loading assignment details..." />
      ) : !request ? (
        <ErrorState message="Assignment details are unavailable." onRetry={() => void refetch()} />
      ) : (
        <div className="space-y-6">
          {actionError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {actionError}
            </div>
          )}
          {actionSuccess && (
            <div role="status" className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
              {actionSuccess}
            </div>
          )}

          <section className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm text-[var(--muted)]">Request ID</p>
                <p className="font-mono text-sm text-gray-700">{request.id}</p>
                <h2 className="mt-3 text-2xl font-bold text-[var(--foreground)]">
                  {request.wasteCategory?.name || "Unknown category"}
                </h2>
                <p className="mt-1 text-[var(--muted)]">
                  Requested {formatAmount(request.quantity)} {request.unit}
                  {items.length > 1 ? ` (+${items.length - 1} more)` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusBadge
                  label={formatCollectionStatus(request.collectionStatus)}
                  tone={collectionStatusTone(request.collectionStatus)}
                />
                <StatusBadge
                  label={`Payment: ${formatPaymentStatus(request.paymentStatus)}`}
                  tone={paymentStatusTone(request.paymentStatus)}
                />
              </div>
            </div>

            {action && (
              <div className="mt-6 border-t border-[var(--border)] pt-5">
                <p className="text-sm text-[var(--muted)]">
                  {action.nextStatus === "IN_PROGRESS"
                    ? "Start collection when you have reached the pickup location and begun the work."
                    : "Mark as collected when the waste has been physically collected from the customer."}
                </p>
                <button
                  type="button"
                  onClick={() => void handleStatusUpdate(action)}
                  disabled={busy}
                  className="mt-4 rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {updating ? action.loadingLabel : action.label}
                </button>
              </div>
            )}

            {request.collectionStatus === "AWAITING_PAYMENT" && (
              <p className="mt-6 rounded-xl bg-orange-50 px-4 py-3 text-sm text-orange-800">
                This request is awaiting customer payment. Recycling processing is locked until payment is verified.
              </p>
            )}
            {request.collectionStatus === "PAID" && !allProcessed && (
              <p className="mt-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                Payment is verified. Record recycling/processing results below for each collected category.
              </p>
            )}
            {allProcessed && request.collectionStatus !== "COMPLETED" && (
              <div className="mt-6 flex flex-col gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 sm:flex-row sm:items-center sm:justify-between">
                <p>All categories have been processed. You can mark this request as completed.</p>
                <button
                  type="button"
                  onClick={() => void handleComplete()}
                  disabled={busy}
                  className="self-start rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {completing ? "Completing..." : "Mark completed"}
                </button>
              </div>
            )}
            {request.collectionStatus === "COMPLETED" && (
              <p className="mt-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                This collection request is completed.
              </p>
            )}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-[var(--foreground)]">Pickup details</h3>
              <dl className="mt-4 space-y-4">
                <div>
                  <dt className="text-sm text-[var(--muted)]">Customer</dt>
                  <dd className="font-medium text-[var(--foreground)]">{request.customer?.name || "Customer"}</dd>
                </div>
                <div>
                  <dt className="text-sm text-[var(--muted)]">Pickup address</dt>
                  <dd className="font-medium text-[var(--foreground)]">{request.pickupAddress}</dd>
                </div>
                <div>
                  <dt className="text-sm text-[var(--muted)]">Preferred pickup slot</dt>
                  <dd className="font-medium text-[var(--foreground)]">
                    {formatDate(request.preferredPickupDate)} / {request.preferredPickupTime}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-[var(--muted)]">Confirmed pickup slot</dt>
                  <dd className="font-medium text-[var(--foreground)]">
                    {request.confirmedPickupDate
                      ? `${formatDate(request.confirmedPickupDate)} / ${request.confirmedPickupTime || "-"}`
                      : "Not scheduled yet"}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-[var(--muted)]">Actual waste recorded at</dt>
                  <dd className="font-medium text-[var(--foreground)]">{request.actualWasteRecordedAt ? formatDate(request.actualWasteRecordedAt) : "Not recorded"}</dd>
                </div>
                {request.collectionProofImageUrl && (
                  <div>
                    <dt className="text-sm text-[var(--muted)]">Collection proof</dt>
                    <dd>
                      <a href={request.collectionProofImageUrl} target="_blank" rel="noreferrer" className="font-medium text-green-700 hover:underline">View proof</a>
                    </dd>
                  </div>
                )}
                {request.serviceArea?.name && (
                  <div>
                    <dt className="text-sm text-[var(--muted)]">Service area</dt>
                    <dd className="font-medium text-[var(--foreground)]">{request.serviceArea.name}</dd>
                  </div>
                )}
              </dl>
            </section>

            <section className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-[var(--foreground)]">Waste details</h3>
              <dl className="mt-4 space-y-4">
                <div>
                  <dt className="text-sm text-[var(--muted)]">Requested quantity</dt>
                  <dd className="font-medium text-[var(--foreground)]">{formatAmount(request.quantity)} {request.unit}</dd>
                </div>
                <div>
                  <dt className="text-sm text-[var(--muted)]">Waste details</dt>
                  <dd className="whitespace-pre-wrap text-gray-700">{request.wasteDetails}</dd>
                </div>
                {request.additionalNotes && (
                  <div>
                    <dt className="text-sm text-[var(--muted)]">Additional notes</dt>
                    <dd className="whitespace-pre-wrap text-gray-700">{request.additionalNotes}</dd>
                  </div>
                )}
              </dl>
            </section>
          </div>

          {canSchedule && (
            <section className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-[var(--foreground)]">Pickup schedule</h3>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Confirm the actual pickup date and time. This saves a real schedule (backend workflow) and notifies the customer.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="schedule-date" className="mb-1 block text-sm font-medium text-gray-700">Confirmed pickup date</label>
                  <input
                    id="schedule-date"
                    type="date"
                    value={effectiveScheduleDate}
                    onChange={(e) => { setScheduleTouched(true); setScheduleDate(e.target.value); }}
                    disabled={busy}
                    className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                  />
                </div>
                <div>
                  <label htmlFor="schedule-time" className="mb-1 block text-sm font-medium text-gray-700">Confirmed pickup time (HH:mm)</label>
                  <input
                    id="schedule-time"
                    type="time"
                    value={effectiveScheduleTime}
                    onChange={(e) => { setScheduleTouched(true); setScheduleTime(e.target.value); }}
                    disabled={busy}
                    className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                  />
                </div>
              </div>
              <div className="mt-4">
                <label htmlFor="schedule-notes" className="mb-1 block text-sm font-medium text-gray-700">Schedule note (optional)</label>
                <input
                  id="schedule-notes"
                  type="text"
                  maxLength={500}
                  value={scheduleNotes}
                  onChange={(e) => setScheduleNotes(e.target.value)}
                  disabled={busy}
                  placeholder="Optional note for this schedule"
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleSchedule()}
                disabled={busy}
                className="mt-4 rounded-lg bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {scheduling ? "Saving schedule..." : request.collectionStatus === "SCHEDULED" ? "Update schedule" : "Confirm schedule"}
              </button>
            </section>
          )}

          <section className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-[var(--foreground)]">Requested categories</h3>
            {items.length === 0 ? (
              <p className="mt-4 text-sm text-[var(--muted)]">No item details are available for this request.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {items.map((item, index) => (
                  <div key={getCategoryId(item) || `${getCategoryLabel(item)}-${index}`} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-[var(--foreground)]">{getCategoryLabel(item)}</p>
                        <p className="mt-1 text-sm text-[var(--muted)]">Requested: {formatAmount(item.quantity)} {item.unit}</p>
                        {typeof item.wasteCategory?.pricePerUnit === "number" && (
                          <p className="mt-1 text-xs text-[var(--muted)]">Saved unit price: {formatAmount(item.wasteCategory.pricePerUnit)} per {item.unit}</p>
                        )}
                      </div>
                      <StatusBadge
                        label={item.processingStatus === "PROCESSED" ? "Processed" : "Not processed"}
                        tone={item.processingStatus === "PROCESSED" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}
                      />
                    </div>
                    <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div><dt className="text-sm text-[var(--muted)]">Actual collected</dt><dd className="font-medium text-[var(--foreground)]">{formatWeight(item.actualCollectedWeight, item.unit)}</dd></div>
                      <div><dt className="text-sm text-[var(--muted)]">Recyclable</dt><dd className="font-medium text-[var(--foreground)]">{formatWeight(item.recyclableQuantity, item.unit)}</dd></div>
                      <div><dt className="text-sm text-[var(--muted)]">Non-recyclable</dt><dd className="font-medium text-[var(--foreground)]">{formatWeight(item.nonRecyclableQuantity, item.unit)}</dd></div>
                      <div><dt className="text-sm text-[var(--muted)]">Processed at</dt><dd className="font-medium text-[var(--foreground)]">{item.processedAt ? formatDate(item.processedAt) : "-"}</dd></div>
                    </dl>
                    {item.collectionNotes && <p className="mt-3 text-sm text-[var(--muted)]">Collection notes: {item.collectionNotes}</p>}
                    {item.processingNotes && <p className="mt-2 text-sm text-[var(--muted)]">Processing notes: {item.processingNotes}</p>}
                    {item.recyclingCenterName && <p className="mt-2 text-sm text-[var(--muted)]">Recycling center: {item.recyclingCenterName}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>

          {canRecordWeights && (
            <section className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-[var(--foreground)]">Record collected weights</h3>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Enter the actual collected weight for each category. Saved weights cannot be changed after that category is processed.
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="collection-date" className="mb-1 block text-sm font-medium text-gray-700">Collection date (optional)</label>
                  <input
                    id="collection-date"
                    type="date"
                    value={collectionDate}
                    onChange={(e) => setCollectionDate(e.target.value)}
                    disabled={busy}
                    className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                  />
                </div>
                <div>
                  <label htmlFor="proof-file" className="mb-1 block text-sm font-medium text-gray-700">Collection proof image/document (optional)</label>
                  <input
                    id="proof-file"
                    type="file"
                    accept={ACCEPTED_UPLOAD_ACCEPT}
                    onChange={handleProofFileChange}
                    disabled={busy}
                    className="block w-full rounded-lg border border-gray-300 bg-white p-2 text-sm text-gray-700 file:mr-3 file:rounded-lg file:border-0 file:bg-green-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-green-700"
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleUploadProof()}
                      disabled={busy || !proofFile}
                      className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {uploadingProof ? "Uploading proof..." : "Upload proof"}
                    </button>
                    {proofFile && <span className="text-xs text-[var(--muted)]">{proofFile.name}</span>}
                  </div>
                </div>
              </div>

              {(proofUrl || request.collectionProofImageUrl) && (
                <p className="mt-3 text-sm text-[var(--muted)]">
                  Proof: {" "}
                  <a
                    href={(proofUrl || request.collectionProofImageUrl) ?? "#"}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-green-700 hover:underline"
                  >
                    View uploaded proof
                  </a>
                  {proofUrl && !request.collectionProofImageUrl ? " (save collected weights to attach)" : ""}
                </p>
              )}

              {recordableItems.length === 0 ? (
                <p className="mt-4 rounded-xl bg-[var(--surface-muted)] px-4 py-3 text-sm text-gray-700">
                  All categories in this request have already been processed.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  {recordableItems.map((item) => {
                    const categoryId = getCategoryId(item);
                    const draft = getWeightDraft(weightDrafts, item);
                    const weightId = `collected-weight-${categoryId}`;
                    const notesId = `collection-notes-${categoryId}`;
                    return (
                      <div key={categoryId} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                        <p className="font-medium text-[var(--foreground)]">{getCategoryLabel(item)}</p>
                        <p className="mt-1 text-sm text-[var(--muted)]">Requested: {formatAmount(item.quantity)} {item.unit}</p>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                          <div>
                            <label htmlFor={weightId} className="mb-1 block text-sm font-medium text-gray-700">Actual collected weight ({item.unit})</label>
                            <input
                              id={weightId}
                              type="number"
                              min="0.01"
                              step="0.01"
                              inputMode="decimal"
                              value={draft.actualCollectedWeight}
                              onChange={(event) => setWeightDraft(categoryId, { actualCollectedWeight: event.target.value })}
                              disabled={busy}
                              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                            />
                          </div>
                          <div>
                            <label htmlFor={notesId} className="mb-1 block text-sm font-medium text-gray-700">Collection notes (optional)</label>
                            <input
                              id={notesId}
                              type="text"
                              maxLength={500}
                              value={draft.collectionNotes}
                              onChange={(event) => setWeightDraft(categoryId, { collectionNotes: event.target.value })}
                              disabled={busy}
                              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => void handleRecordWeights()}
                    disabled={busy}
                    className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {recordingWeights ? "Saving collected weights..." : "Save collected weights"}
                  </button>
                </div>
              )}
            </section>
          )}

          <section className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-[var(--foreground)]">Fee and payment status</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                <p className="text-sm text-[var(--muted)]">Estimated amount</p>
                <p className="mt-1 text-lg font-semibold text-[var(--foreground)]">{formatAmount(request.estimatedAmount)}</p>
              </div>
              <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                <p className="text-sm text-[var(--muted)]">Final fee</p>
                <p className="mt-1 text-lg font-semibold text-[var(--foreground)]">{formatAmount(request.finalAmount ?? request.feeCalculation?.totalAmount ?? null)}</p>
              </div>
              <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                <p className="text-sm text-[var(--muted)]">Request status</p>
                <p className="mt-1 text-sm font-semibold text-[var(--foreground)]">{formatCollectionStatus(request.collectionStatus)}</p>
              </div>
              <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                <p className="text-sm text-[var(--muted)]">Payment status</p>
                <p className="mt-1 text-sm font-semibold text-[var(--foreground)]">{formatPaymentStatus(request.paymentStatus)}</p>
              </div>
            </div>

            {canCalculateFee && (
              <div className="mt-4 flex flex-col gap-3 rounded-xl bg-orange-50 px-4 py-3 text-sm text-orange-800 sm:flex-row sm:items-center sm:justify-between">
                <p>Confirm the final fee from recorded weights and saved unit prices. You cannot enter an arbitrary amount.</p>
                <button
                  type="button"
                  onClick={() => void handleCalculateFee()}
                  disabled={busy}
                  className="self-start rounded-lg bg-orange-700 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {calculatingFee ? "Calculating..." : "Confirm final fee"}
                </button>
              </div>
            )}

            {request.feeCalculation && (
              <>
                <p className="mt-4 text-sm text-[var(--muted)]">
                  Final fee was calculated on the backend from actual collected weights and saved unit prices.
                </p>
                <div className="mt-4 overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border)] text-left text-[var(--muted)]">
                        <th className="py-2 pr-4 font-medium">Category</th>
                        <th className="py-2 pr-4 font-medium">Collected</th>
                        <th className="py-2 pr-4 font-medium">Price/unit</th>
                        <th className="py-2 font-medium">Line total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {request.feeCalculation.lineItems.map((line) => (
                        <tr key={line.wasteCategoryId} className="border-b border-[var(--border)] text-gray-700">
                          <td className="py-2 pr-4">{line.categoryName}</td>
                          <td className="py-2 pr-4">{formatAmount(line.actualCollectedWeight)} {line.unit}</td>
                          <td className="py-2 pr-4">{formatAmount(line.pricePerUnit)}</td>
                          <td className="py-2">{formatAmount(line.lineTotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-4 text-base font-semibold text-[var(--foreground)]">
                  Total: {formatAmount(request.feeCalculation.totalAmount)} {request.feeCalculation.currency}
                </p>
              </>
            )}

            {request.collectionStatus === "AWAITING_PAYMENT" && (
              <p className="mt-4 rounded-xl bg-orange-50 px-4 py-3 text-sm text-orange-800">
                Final fee is set. The customer must complete payment before recycling processing can be recorded.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-[var(--foreground)]">Recycling processing</h3>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Record recyclable and non-recyclable quantities after payment is verified. The two values must equal the actual collected weight.
            </p>

            {!request.finalAmount && !request.feeCalculation && !isPaid && (
              <p className="mt-4 rounded-xl bg-[var(--surface-muted)] px-4 py-3 text-sm text-gray-700">
                No final fee has been recorded yet. Fee calculation and payment happen before processing when a payment is required.
              </p>
            )}

            {paymentDue && (
              <p className="mt-4 rounded-xl bg-orange-50 px-4 py-3 text-sm text-orange-800">
                Payment is not completed. Processing is locked until the customer pays the final collection fee.
              </p>
            )}

            {canProcess && processableItems.length === 0 && (
              <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                All categories have already been processed.
              </p>
            )}

            {canProcess && processableItems.length > 0 && (
              <div className="mt-4 space-y-4">
                {processableItems.map((item) => {
                  const categoryId = getCategoryId(item);
                  const draft = getProcessingDraft(processingDrafts, item);
                  const recyclableId = `recyclable-${categoryId}`;
                  const nonRecyclableId = `non-recyclable-${categoryId}`;
                  const centerId = `recycling-center-${categoryId}`;
                  const notesId = `processing-notes-${categoryId}`;
                  const actual = item.actualCollectedWeight;
                  return (
                    <div key={categoryId} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-[var(--foreground)]">{getCategoryLabel(item)}</p>
                          <p className="mt-1 text-sm text-[var(--muted)]">
                            Actual collected: {formatWeight(actual, item.unit)}
                          </p>
                        </div>
                        <StatusBadge label="Pending processing" tone="bg-amber-50 text-amber-700" />
                      </div>

                      {actual === null ? (
                        <p className="mt-3 text-sm text-red-700">Record actual collected weight before processing this category.</p>
                      ) : (
                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                          <div>
                            <label htmlFor={recyclableId} className="mb-1 block text-sm font-medium text-gray-700">Recyclable weight ({item.unit})</label>
                            <input
                              id={recyclableId}
                              type="number"
                              min="0"
                              step="0.01"
                              inputMode="decimal"
                              value={draft.recyclableQuantity}
                              onChange={(e) => setProcessingDraft(categoryId, { recyclableQuantity: e.target.value })}
                              disabled={busy}
                              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                            />
                          </div>
                          <div>
                            <label htmlFor={nonRecyclableId} className="mb-1 block text-sm font-medium text-gray-700">Non-recyclable weight ({item.unit})</label>
                            <input
                              id={nonRecyclableId}
                              type="number"
                              min="0"
                              step="0.01"
                              inputMode="decimal"
                              value={draft.nonRecyclableQuantity}
                              onChange={(e) => setProcessingDraft(categoryId, { nonRecyclableQuantity: e.target.value })}
                              disabled={busy}
                              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                            />
                          </div>
                          <div>
                            <label htmlFor={centerId} className="mb-1 block text-sm font-medium text-gray-700">Recycling center (optional)</label>
                            <input
                              id={centerId}
                              type="text"
                              maxLength={200}
                              value={draft.recyclingCenterName}
                              onChange={(e) => setProcessingDraft(categoryId, { recyclingCenterName: e.target.value })}
                              disabled={busy}
                              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                            />
                          </div>
                          <div>
                            <label htmlFor={notesId} className="mb-1 block text-sm font-medium text-gray-700">Processing notes (optional)</label>
                            <input
                              id={notesId}
                              type="text"
                              maxLength={1000}
                              value={draft.processingNotes}
                              onChange={(e) => setProcessingDraft(categoryId, { processingNotes: e.target.value })}
                              disabled={busy}
                              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => void handleProcessItems()}
                  disabled={busy}
                  className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {processingItems ? "Saving processing results..." : "Save processing results"}
                </button>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-blue-200 bg-blue-50 p-6 text-sm text-blue-900">
            <h3 className="font-semibold">Operator workflow</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Confirm pickup schedule for assigned requests.</li>
              <li>Record actual collected weights and optional proof.</li>
              <li>Start/mark collection status as work progresses.</li>
              <li>Confirm the backend-calculated final fee; the customer is notified to pay.</li>
              <li>After payment is verified, record recycling results for each category.</li>
              <li>When all categories are processed, mark the request as completed.</li>
            </ul>
          </section>
        </div>
      )}
    </OperatorShell>
  );
}
