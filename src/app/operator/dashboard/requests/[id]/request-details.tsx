"use client";

import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import OperatorShell from "@/components/operator/operator-shell";
import { ErrorState, FieldError, StatusBadge } from "@/components/customer/feedback";
import { RequestDetailSkeleton } from "@/components/ui/skeletons";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { syncAfterOperatorRequestMutation } from "@/lib/resource-sync";
import { getApiMessage } from "@/lib/api";
import {
  completeOperatorAssignment,
  getOperatorAssignment,
  processOperatorRequestItems,
  recordOperatorCollectedWeights,
  scheduleOperatorAssignment,
  type OperatorAssignment,
} from "@/lib/operator-api";
import { listActiveRecyclingCenters, type ActiveRecyclingCenter } from "@/lib/recycling-center-api";
import { uploadFile, UPLOAD_ACCEPTED_TYPES, UPLOAD_MAX_BYTES } from "@/lib/upload-api";
import {
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
  formatDate,
  formatPaymentStatus,
  nextRequiredStep,
  paymentStatusTone,
} from "@/lib/request-display";

interface RequestDetailsProps {
  requestId: string;
}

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
// Mirrors the backend schedule validation (confirmedPickupTime HH:mm, 00:00-23:59).
const PICKUP_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_WEIGHT = 1000000;

type FieldErrors = Record<string, string>;
const INVALID_FIELD_CLASSES = "border-red-400 bg-red-50/40";
const VALID_FIELD_CLASSES = "border-gray-300";

// Scheduled pickup instant in Bangladesh time (UTC+6, no DST). The backend
// performs the authoritative check; this only controls the UI affordance.
function resolveScheduledMs(date: string | null | undefined, time: string | null | undefined): number | null {
  if (!date || !time) return null;
  const datePart = date.slice(0, 10);
  const instant = new Date(`${datePart}T${time}:00+06:00`).getTime();
  return Number.isNaN(instant) ? null : instant;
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
  const toast = useToast();
  const confirm = useConfirm();
  const userId = session?.user?.id ?? "anonymous";
  const [scheduling, setScheduling] = useState(false);
  const [recordingWeights, setRecordingWeights] = useState(false);
  const [processingItems, setProcessingItems] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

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
  const [centers, setCenters] = useState<ActiveRecyclingCenter[]>([]);
  // `null` means still loading; an array (possibly empty on error) means loaded.
  const [centersLoading, setCentersLoading] = useState<boolean>(true);

  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  // Per-field validation messages keyed by input id so they render next to the relevant input.
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const clearFieldError = (key: string) => {
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const loadRequest = useCallback(
    async () => getOperatorAssignment(call, requestId),
    [call, requestId],
  );

  const { state, refetch } = useCustomerResource<OperatorAssignment>(
    `operator-request:${userId}:${requestId}`,
    loadRequest,
    isOperator,
    true,
  );
  const request = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  // Revalidate affected caches across roles after successful mutation.
  // Optional recycling center selector: only active centers are selectable.
  // Loading starts as true and is cleared from the async callback (never
  // synchronously inside the effect body).
  useEffect(() => {
    if (!isOperator) return;
    let active = true;
    listActiveRecyclingCenters(call)
      .then((list) => {
        if (active) setCenters(list);
      })
      .catch(() => {
        if (active) setCenters([]);
      })
      .finally(() => {
        if (active) setCentersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [call, isOperator]);

  const weightDrafts =
    draftState.requestId === (request?.id ?? "")
      ? draftState.drafts
      : buildWeightDrafts(request);

  const processingDrafts =
    processingDraftState.requestId === (request?.id ?? "")
      ? processingDraftState.drafts
      : buildProcessingDrafts(request);

  const busy = scheduling || recordingWeights || processingItems || completing || uploadingProof;
  const items = request?.items ?? [];

  // Step 3: only an APPROVED request can have its pickup schedule confirmed.
  const canSchedule = request ? request.collectionStatus === "APPROVED" : false;

  // Step 4: only SCHEDULED requests can be collected, and only once the scheduled
  // pickup time has arrived (server time is authoritative; this is a UI guard).
  const scheduledMs = request
    ? resolveScheduledMs(request.confirmedPickupDate, request.confirmedPickupTime)
    : null;
  const scheduleReached = scheduledMs === null ? true : nowMs >= scheduledMs;
  const canRecordWeights = request
    ? request.collectionStatus === "SCHEDULED" && scheduleReached
    : false;

  const recordableItems = canRecordWeights
    ? items.filter((item) => item.processingStatus !== "PROCESSED" && Boolean(getCategoryId(item)))
    : [];

  // Step 7: recycling can only be recorded when the request is PAID and the
  // payment status is PAID (server-verified payment).
  const canProcess =
    !!request &&
    request.collectionStatus === "PAID" &&
    request.paymentStatus === "PAID";

  const processableItems = canProcess
    ? items.filter((item) => item.processingStatus !== "PROCESSED" && Boolean(getCategoryId(item)))
    : [];

  const allProcessed = items.length > 0 && items.every((item) => item.processingStatus === "PROCESSED");
  const canComplete =
    !!request &&
    request.collectionStatus === "PAID" &&
    request.paymentStatus === "PAID" &&
    allProcessed;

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

  const handleSchedule = async () => {
    if (!request || busy) return;
    const confirmedPickupDate = effectiveScheduleDate;
    const confirmedPickupTime = effectiveScheduleTime.trim();
    if (!confirmedPickupDate) {
      setFieldErrors({ "schedule-date": "Select a confirmed pickup date." });
      setActionError("Select a confirmed pickup date.");
      return;
    }
    if (!PICKUP_TIME_PATTERN.test(confirmedPickupTime)) {
      setFieldErrors({ "schedule-time": "Enter a confirmed pickup time in HH:mm format (00:00-23:59)." });
      setActionError("Enter a confirmed pickup time in HH:mm format.");
      return;
    }
    setFieldErrors({});

    setScheduling(true);
    setActionError("");
    setActionSuccess("");
    try {
      await scheduleOperatorAssignment(call, requestId, {
        confirmedPickupDate,
        confirmedPickupTime,
        ...(scheduleNotes.trim() ? { notes: scheduleNotes.trim() } : {}),
      });
      // Start/refresh affected caches first so the awaited refetch joins the
      // same in-flight request instead of firing a duplicate API call.
      syncAfterOperatorRequestMutation();
      await refetch();
      setActionSuccess("Pickup schedule saved.");
      toast.success("Pickup scheduled", "The request status is now Scheduled.");
      setScheduleNotes("");
    } catch (caught) {
      const message = getApiMessage(caught);
      setActionError(message);
      toast.error("Could not save schedule", message);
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
    clearFieldError("proof-file");
  };

  const handleUploadProof = async () => {
    if (!proofFile || busy) return;
    if (!UPLOAD_ACCEPTED_TYPES.includes(proofFile.type as (typeof UPLOAD_ACCEPTED_TYPES)[number])) {
      const msg = "Proof image/document must be JPEG, PNG, WebP, or PDF.";
      setFieldErrors({ "proof-file": msg });
      setActionError(msg);
      toast.error("Invalid proof file", msg);
      return;
    }
    if (proofFile.size <= 0) {
      const msg = "Proof file cannot be empty.";
      setFieldErrors({ "proof-file": msg });
      setActionError(msg);
      toast.error("Invalid proof file", msg);
      return;
    }
    if (proofFile.size > UPLOAD_MAX_BYTES) {
      const msg = "Proof file must be 5 MiB or smaller.";
      setFieldErrors({ "proof-file": msg });
      setActionError(msg);
      toast.error("Invalid proof file", msg);
      return;
    }
    clearFieldError("proof-file");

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
      toast.success("Proof uploaded", "Save collected weights to attach it to this request.");
    } catch (caught) {
      const message = getApiMessage(caught, "Could not upload proof image.");
      setActionError(message);
      toast.error("Could not upload proof", message);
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

    const invalidEntry = entries.find((entry) => !entry.categoryId || !Number.isFinite(entry.weight) || entry.weight < 0 || entry.weight > MAX_WEIGHT);
    if (invalidEntry) {
      const msg = `Enter a valid collected weight between 0 and ${MAX_WEIGHT} for ${invalidEntry.name}.`;
      setFieldErrors({ [`collected-weight-${invalidEntry.categoryId}`]: msg });
      setActionError(`Enter a valid non-negative collected weight for ${invalidEntry.name}.`);
      return;
    }
    if (entries.reduce((sum, entry) => sum + entry.weight, 0) <= 0) {
      setFieldErrors({ "collection-total": "Total collected weight must be greater than 0." });
      setActionError("Total collected weight must be greater than 0.");
      return;
    }

    if (collectionDate && Number.isNaN(new Date(collectionDate).getTime())) {
      setFieldErrors({ "collection-date": "Collection date is invalid." });
      setActionError("Collection date is invalid.");
      return;
    }
    setFieldErrors({});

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
      });
      syncAfterOperatorRequestMutation();
      await refetch();
      const successMessage = "Collected weights saved. The final fee was calculated and the customer was notified to pay.";
      setActionSuccess(successMessage);
      toast.success("Collected weights saved", successMessage);
      setProofFile(null);
    } catch (caught) {
      const message = getApiMessage(caught);
      setActionError(message);
      toast.error("Could not save collected weights", message);
      try { await refetch(); } catch { /* keep original error */ }
    } finally {
      setRecordingWeights(false);
    }
  };

  const handleProcessItems = async () => {
    if (!request || busy) return;
    setActionError("");
    setActionSuccess("");

    if (!canProcess) {
      setActionError("Recycling can only be recorded after payment is verified (status PAID with payment PAID).");
      return;
    }

    const entries = processableItems.map((item) => {
      const categoryId = getCategoryId(item);
      const draft = getProcessingDraft(processingDrafts, item);
      const rawRecyclable = draft.recyclableQuantity.trim();
      const rawNonRecyclable = draft.nonRecyclableQuantity.trim();
      const recyclable = rawRecyclable === "" ? NaN : Number(rawRecyclable);
      const nonRecyclable = rawNonRecyclable === "" ? NaN : Number(rawNonRecyclable);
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

    const nextFieldErrors: FieldErrors = {};
    for (const entry of entries) {
      if (!entry.categoryId) { setActionError("A category is missing. Refresh and try again."); return; }
      if (!Number.isFinite(entry.recyclable) || entry.recyclable < 0 || entry.recyclable > MAX_WEIGHT) {
        nextFieldErrors[`recyclable-${entry.categoryId}`] = `Enter a valid recyclable weight between 0 and ${MAX_WEIGHT}.`;
      }
      if (!Number.isFinite(entry.nonRecyclable) || entry.nonRecyclable < 0 || entry.nonRecyclable > MAX_WEIGHT) {
        nextFieldErrors[`non-recyclable-${entry.categoryId}`] = `Enter a valid non-recyclable weight between 0 and ${MAX_WEIGHT}.`;
      }
      if (Number.isFinite(entry.recyclable) && Number.isFinite(entry.nonRecyclable) && entry.recyclable >= 0 && entry.nonRecyclable >= 0 && entry.recyclable + entry.nonRecyclable <= 0) {
        nextFieldErrors[`recyclable-${entry.categoryId}`] = "Recyclable + non-recyclable must be greater than 0.";
      }
      if (
        !nextFieldErrors[`recyclable-${entry.categoryId}`] &&
        !nextFieldErrors[`non-recyclable-${entry.categoryId}`] &&
        typeof entry.actual === "number" &&
        Math.abs((entry.recyclable + entry.nonRecyclable) - entry.actual) > 0.0001
      ) {
        nextFieldErrors[`non-recyclable-${entry.categoryId}`] = `Recyclable + non-recyclable must equal the actual collected weight (${formatAmount(entry.actual)}).`;
      }
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      for (const entry of entries) {
        if (!entry.categoryId) continue;
        if (nextFieldErrors[`recyclable-${entry.categoryId}`]) {
          setActionError(nextFieldErrors[`recyclable-${entry.categoryId}`]);
          return;
        }
        if (nextFieldErrors[`non-recyclable-${entry.categoryId}`]) {
          setActionError(nextFieldErrors[`non-recyclable-${entry.categoryId}`]);
          return;
        }
      }
      return;
    }
    setFieldErrors({});

    const confirmed = await confirm({ title: "Submit processing results?", description: "Recycling processing results will be saved. Processed categories cannot be edited.", confirmLabel: "Submit results", tone: "warning" });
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
      syncAfterOperatorRequestMutation();
      await refetch();
      setActionSuccess("Recycling processing results saved.");
      toast.success("Processing saved", "Recycling results were recorded for the selected categories.");
    } catch (caught) {
      const message = getApiMessage(caught);
      setActionError(message);
      toast.error("Could not save processing results", message);
      try { await refetch(); } catch { /* keep original error */ }
    } finally {
      setProcessingItems(false);
    }
  };

  const handleComplete = async () => {
    if (!request || busy || !canComplete) return;
    const ok = await confirm({ title: "Mark request as completed?", description: "This request will be marked as completed. Payment must be verified and every category must already be processed.", confirmLabel: "Mark completed", tone: "success" });
    if (!ok) return;
    setCompleting(true);
    setActionError("");
    setActionSuccess("");
    try {
      await completeOperatorAssignment(call, requestId);
      syncAfterOperatorRequestMutation();
      await refetch();
      setActionSuccess("Collection request completed.");
      toast.success("Request completed", "All categories were processed and the request is now completed.");
    } catch (caught) {
      const message = getApiMessage(caught);
      setActionError(message);
      toast.error("Could not complete request", message);
      try { await refetch(); } catch { /* keep original error */ }
    } finally {
      setCompleting(false);
    }
  };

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
        <RequestDetailSkeleton label="Loading assignment details" />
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
                <p className="text-sm text-[var(--muted)]">Request number</p>
                <p className="font-mono text-sm font-semibold text-gray-800">
                  {request.requestNumber ?? `#${request.id.slice(-8).toUpperCase()}`}
                </p>
                <p className="mt-1 break-all font-mono text-xs text-gray-500">{request.id}</p>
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

            {!["COMPLETED", "CANCELLED", "REJECTED"].includes(request.collectionStatus) && (
              <div className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-3 text-sm text-[var(--muted)]">
                <span className="font-semibold text-[var(--foreground)]">Next required step: </span>
                {nextRequiredStep(request.collectionStatus)}
              </div>
            )}

            {request.collectionStatus === "APPROVED" && (
              <p className="mt-4 rounded-xl bg-violet-50 px-4 py-3 text-sm text-violet-800">
                Confirm the pickup date and time in the Pickup schedule section below. Scheduling moves the request to SCHEDULED and notifies the customer.
              </p>
            )}

            {request.collectionStatus === "SCHEDULED" && !scheduleReached && (
              <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Collection is not available until the confirmed pickup time
                {request.confirmedPickupDate ? ` (${formatDate(request.confirmedPickupDate)}${request.confirmedPickupTime ? `, ${request.confirmedPickupTime}` : ""})` : ""}.
                Recording collected weights unlocks once that time has arrived.
              </p>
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
            {canComplete && (
              <div className="mt-6 flex flex-col gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800 sm:flex-row sm:items-center sm:justify-between">
                <p>Payment is verified and all categories have been processed. You can mark this request as completed.</p>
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
                Confirm the actual pickup date and time for this approved request. Saving moves the request to SCHEDULED and notifies the customer.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="schedule-date" className="mb-1 block text-sm font-medium text-gray-700">Confirmed pickup date</label>
                  <input
                    id="schedule-date"
                    type="date"
                    value={effectiveScheduleDate}
                    onChange={(e) => { setScheduleTouched(true); setScheduleDate(e.target.value); clearFieldError("schedule-date"); setActionError(""); }}
                    disabled={busy}
                    aria-invalid={Boolean(fieldErrors["schedule-date"])}
                    aria-describedby={fieldErrors["schedule-date"] ? "schedule-date-error" : undefined}
                    className={`w-full rounded-lg border px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100 ${fieldErrors["schedule-date"] ? INVALID_FIELD_CLASSES : VALID_FIELD_CLASSES}`}
                  />
                  <FieldError id="schedule-date-error" message={fieldErrors["schedule-date"]} />
                </div>
                <div>
                  <label htmlFor="schedule-time" className="mb-1 block text-sm font-medium text-gray-700">Confirmed pickup time (HH:mm)</label>
                  <input
                    id="schedule-time"
                    type="time"
                    value={effectiveScheduleTime}
                    onChange={(e) => { setScheduleTouched(true); setScheduleTime(e.target.value); clearFieldError("schedule-time"); setActionError(""); }}
                    disabled={busy}
                    aria-invalid={Boolean(fieldErrors["schedule-time"])}
                    aria-describedby={fieldErrors["schedule-time"] ? "schedule-time-error" : undefined}
                    className={`w-full rounded-lg border px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100 ${fieldErrors["schedule-time"] ? INVALID_FIELD_CLASSES : VALID_FIELD_CLASSES}`}
                  />
                  <FieldError id="schedule-time-error" message={fieldErrors["schedule-time"]} />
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
                {scheduling ? "Saving schedule..." : "Confirm schedule"}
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
                        {typeof item.estimatedPricePerUnit === "number" && (
                          <p className="mt-1 text-xs text-[var(--muted)]">Saved unit price: {formatAmount(item.estimatedPricePerUnit)} per {item.unit}</p>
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
                Enter the actual collected weight for every category. Saving validates all categories, calculates the final fee from the saved unit prices on the backend, moves the request to AWAITING_PAYMENT, and notifies the customer to pay.
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="collection-date" className="mb-1 block text-sm font-medium text-gray-700">Collection date (optional)</label>
                  <input
                    id="collection-date"
                    type="date"
                    value={collectionDate}
                    onChange={(e) => { setCollectionDate(e.target.value); clearFieldError("collection-date"); setActionError(""); }}
                    disabled={busy}
                    aria-invalid={Boolean(fieldErrors["collection-date"])}
                    aria-describedby={fieldErrors["collection-date"] ? "collection-date-error" : undefined}
                    className={`w-full rounded-lg border px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100 ${fieldErrors["collection-date"] ? INVALID_FIELD_CLASSES : VALID_FIELD_CLASSES}`}
                  />
                  <FieldError id="collection-date-error" message={fieldErrors["collection-date"]} />
                </div>
                <div>
                  <label htmlFor="proof-file" className="mb-1 block text-sm font-medium text-gray-700">Collection proof image/document (optional)</label>
                  <input
                    id="proof-file"
                    type="file"
                    accept={ACCEPTED_UPLOAD_ACCEPT}
                    onChange={handleProofFileChange}
                    disabled={busy}
                    aria-invalid={Boolean(fieldErrors["proof-file"])}
                    aria-describedby={fieldErrors["proof-file"] ? "proof-file-error" : undefined}
                    className={`block w-full rounded-lg border bg-white p-2 text-sm text-gray-700 file:mr-3 file:rounded-lg file:border-0 file:bg-green-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-green-700 ${fieldErrors["proof-file"] ? INVALID_FIELD_CLASSES : VALID_FIELD_CLASSES}`}
                  />
                  <FieldError id="proof-file-error" message={fieldErrors["proof-file"]} />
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
                    const weightError = fieldErrors[weightId];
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
                              min="0"
                              max={MAX_WEIGHT}
                              step="0.01"
                              inputMode="decimal"
                              value={draft.actualCollectedWeight}
                              onChange={(event) => { setWeightDraft(categoryId, { actualCollectedWeight: event.target.value }); clearFieldError(weightId); clearFieldError("collection-total"); setActionError(""); }}
                              disabled={busy}
                              aria-invalid={Boolean(weightError)}
                              aria-describedby={weightError ? `${weightId}-error` : undefined}
                              className={`w-full rounded-lg border px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100 ${weightError ? INVALID_FIELD_CLASSES : VALID_FIELD_CLASSES}`}
                            />
                            <FieldError id={`${weightId}-error`} message={weightError} />
                          </div>
                          <div>
                            <label htmlFor={notesId} className="mb-1 block text-sm font-medium text-gray-700">Collection notes (optional)</label>
                            <input
                              id={notesId}
                              type="text"
                              maxLength={1000}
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

                  <FieldError id="collection-total-error" message={fieldErrors["collection-total"]} />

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

            <p className="mt-4 text-sm text-[var(--muted)]">
              The final fee is calculated automatically by the backend from the actual collected weights and the saved category unit prices when you save collected weights. It cannot be entered or changed manually.
            </p>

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

            {request.collectionStatus !== "PAID" && request.collectionStatus !== "COMPLETED" && (
              <p className="mt-4 rounded-xl bg-[var(--surface-muted)] px-4 py-3 text-sm text-gray-700">
                Recycling is locked until the request is PAID and payment is verified. Current status:{" "}
                {formatCollectionStatus(request.collectionStatus)} ({formatPaymentStatus(request.paymentStatus)}). Next required step:{" "}
                {nextRequiredStep(request.collectionStatus)}
              </p>
            )}

            {request.collectionStatus === "PAID" && request.paymentStatus !== "PAID" && (
              <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                Payment is not verified as PAID. Recycling cannot be recorded.
              </p>
            )}

            {request.collectionStatus === "COMPLETED" && (
              <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                This request is completed. Its recycling records are final.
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
                  const recyclableError = fieldErrors[recyclableId];
                  const nonRecyclableError = fieldErrors[nonRecyclableId];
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
                              max={MAX_WEIGHT}
                              step="0.01"
                              inputMode="decimal"
                              value={draft.recyclableQuantity}
                              onChange={(e) => { setProcessingDraft(categoryId, { recyclableQuantity: e.target.value }); clearFieldError(recyclableId); clearFieldError(nonRecyclableId); setActionError(""); }}
                              disabled={busy}
                              aria-invalid={Boolean(recyclableError)}
                              aria-describedby={recyclableError ? `${recyclableId}-error` : undefined}
                              className={`w-full rounded-lg border px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100 ${recyclableError ? INVALID_FIELD_CLASSES : VALID_FIELD_CLASSES}`}
                            />
                            <FieldError id={`${recyclableId}-error`} message={recyclableError} />
                          </div>
                          <div>
                            <label htmlFor={nonRecyclableId} className="mb-1 block text-sm font-medium text-gray-700">Non-recyclable weight ({item.unit})</label>
                            <input
                              id={nonRecyclableId}
                              type="number"
                              min="0"
                              max={MAX_WEIGHT}
                              step="0.01"
                              inputMode="decimal"
                              value={draft.nonRecyclableQuantity}
                              onChange={(e) => { setProcessingDraft(categoryId, { nonRecyclableQuantity: e.target.value }); clearFieldError(nonRecyclableId); clearFieldError(recyclableId); setActionError(""); }}
                              disabled={busy}
                              aria-invalid={Boolean(nonRecyclableError)}
                              aria-describedby={nonRecyclableError ? `${nonRecyclableId}-error` : undefined}
                              className={`w-full rounded-lg border px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100 ${nonRecyclableError ? INVALID_FIELD_CLASSES : VALID_FIELD_CLASSES}`}
                            />
                            <FieldError id={`${nonRecyclableId}-error`} message={nonRecyclableError} />
                          </div>
                          <div>
                            <label htmlFor={centerId} className="mb-1 block text-sm font-medium text-gray-700">Recycling center (optional)</label>
                            <select
                              id={centerId}
                              value={draft.recyclingCenterName}
                              onChange={(e) => setProcessingDraft(categoryId, { recyclingCenterName: e.target.value })}
                              disabled={busy || centersLoading}
                              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
                            >
                              <option value="">{centersLoading ? "Loading recycling centers..." : "No recycling center"}</option>
                              {centers.map((center) => (
                                <option key={center.id} value={center.name}>
                                  {center.name}
                                </option>
                              ))}
                            </select>
                            <p className="mt-1 text-xs text-[var(--muted)]">
                              Only active recycling centers are listed. Leave empty if none was used.
                            </p>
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
              <li>Confirm the pickup schedule for an APPROVED request (moves it to SCHEDULED).</li>
              <li>After the scheduled time has arrived, record the actual collected weight for every category. The backend validates all categories, calculates the final fee from saved unit prices, and moves the request to AWAITING_PAYMENT.</li>
              <li>Wait for the customer to pay through Stripe and for the backend to verify the payment (status PAID).</li>
              <li>After payment is verified, record recycling results for each category: recyclable + non-recyclable must equal the collected weight.</li>
              <li>When every category is processed, mark the request as completed.</li>
            </ul>
          </section>
        </div>
      )}
    </OperatorShell>
  );
}
