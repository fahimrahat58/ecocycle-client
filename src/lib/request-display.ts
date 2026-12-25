import type { CollectionRequest, CollectionStatus, RequestPaymentStatus, RequestItem } from "./customer-api";

const COLLECTION_STATUS_LABELS: Record<CollectionStatus, string> = {
  PENDING: "Pending",
  REQUESTED: "Requested",
  APPROVED: "Approved",
  ASSIGNED: "Assigned",
  SCHEDULED: "Scheduled",
  IN_PROGRESS: "In progress",
  COLLECTED: "Collected",
  AWAITING_PAYMENT: "Awaiting payment",
  PAID: "Paid",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  REJECTED: "Rejected",
};

const COLLECTION_STATUS_TONES: Record<CollectionStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  REQUESTED: "bg-sky-50 text-sky-700",
  APPROVED: "bg-teal-50 text-teal-700",
  ASSIGNED: "bg-blue-50 text-blue-700",
  SCHEDULED: "bg-violet-50 text-violet-700",
  IN_PROGRESS: "bg-indigo-50 text-indigo-700",
  COLLECTED: "bg-green-50 text-green-700",
  AWAITING_PAYMENT: "bg-orange-50 text-orange-700",
  PAID: "bg-emerald-50 text-emerald-700",
  COMPLETED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-gray-100 text-gray-600",
  REJECTED: "bg-red-50 text-red-700",
};

const PAYMENT_STATUS_LABELS: Record<RequestPaymentStatus, string> = {
  UNPAID: "Unpaid",
  PENDING: "Pending",
  PAID: "Paid",
  FAILED: "Failed",
  CANCELLED: "Cancelled",
};

const PAYMENT_STATUS_TONES: Record<RequestPaymentStatus, string> = {
  UNPAID: "bg-gray-100 text-gray-600",
  PENDING: "bg-amber-50 text-amber-700",
  PAID: "bg-green-50 text-green-700",
  FAILED: "bg-red-50 text-red-700",
  CANCELLED: "bg-gray-100 text-gray-600",
};

export const formatCollectionStatus = (status: CollectionStatus): string => COLLECTION_STATUS_LABELS[status];
export const collectionStatusTone = (status: CollectionStatus): string => COLLECTION_STATUS_TONES[status];
export const formatPaymentStatus = (status: RequestPaymentStatus | undefined): string => (status ? PAYMENT_STATUS_LABELS[status] : "Not available");
export const paymentStatusTone = (status: RequestPaymentStatus | undefined): string => (status ? PAYMENT_STATUS_TONES[status] : "bg-gray-100 text-gray-600");

export const formatDate = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(date);
};

export const formatAmount = (amount: number | null | undefined): string => {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "-";
  return new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount);
};

// Short public request number, matching the server's formatRequestNumber().
export const formatRequestNumber = (id: string): string => `#${id.slice(-8).toUpperCase()}`;

export const formatWeight = (value: number | null | undefined): string => {
  if (typeof value !== "number" || !Number.isFinite(value)) return "-";
  return `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} kg`;
};

// Formats a quantity together with its unit (kg, lb, tons, liters, pieces).
export const formatQuantityWithUnit = (value: number | null | undefined, unit: string): string => {
  if (typeof value !== "number" || !Number.isFinite(value)) return "-";
  const formatted = value.toLocaleString(undefined, { maximumFractionDigits: 3 });
  return `${formatted} ${unit}`;
};

// Client-side visibility only. The backend always re-checks these rules.
// Strict workflow: REQUESTED -> CANCELLED and APPROVED -> CANCELLED only.
// PENDING is kept as the legacy alias of REQUESTED for old records.
const CANCELLABLE_STATUSES = new Set<CollectionStatus>([
  "PENDING",
  "REQUESTED",
  "APPROVED",
]);

export const canCancelRequest = (request: CollectionRequest): boolean =>
  CANCELLABLE_STATUSES.has(request.collectionStatus) && request.paymentStatus === "UNPAID";

// Step 6: payment can only start when the backend has moved the request to
// AWAITING_PAYMENT after collection and final-fee calculation.
export const canPayRequest = (request: CollectionRequest): boolean =>
  request.collectionStatus === "AWAITING_PAYMENT" &&
  typeof request.finalAmount === "number" && Number.isFinite(request.finalAmount) && request.finalAmount > 0 &&
  request.paymentStatus !== "PAID" && request.paymentStatus !== "PENDING";

// Human-readable description of the next required workflow step for a status.
export const nextRequiredStep = (status: CollectionStatus): string => {
  switch (status) {
    case "PENDING":
    case "REQUESTED":
      return "Waiting for an admin to review the request and assign an operator.";
    case "APPROVED":
      return "Waiting for the assigned operator to confirm the pickup schedule.";
    case "SCHEDULED":
      return "Waiting for the assigned operator to collect the waste at the scheduled time.";
    case "COLLECTED":
      return "Waiting for the backend to calculate the final fee.";
    case "AWAITING_PAYMENT":
      return "Waiting for the customer to complete payment through Stripe.";
    case "PAID":
      return "Waiting for the assigned operator to record recycling for every category and complete the request.";
    case "COMPLETED":
      return "This request is completed.";
    case "REJECTED":
      return "This request was rejected.";
    case "CANCELLED":
      return "This request was cancelled.";
    default:
      return "";
  }
};

// Whether the operator can record recycling for the request right now.
export const canRecordRecycling = (request: CollectionRequest): boolean =>
  request.collectionStatus === "PAID" &&
  request.paymentStatus === "PAID" &&
  (request.items ?? []).some((item) => item.processingStatus !== "PROCESSED");

// Whether every category has a valid completed recycling record.
export const isRecyclingComplete = (request: CollectionRequest): boolean => {
  const items = request.items ?? [];
  if (items.length === 0) return false;
  return items.every((item) => {
    if (item.processingStatus !== "PROCESSED") return false;
    const actual = item.actualCollectedWeight;
    const recyclable = item.recyclableQuantity;
    const nonRecyclable = item.nonRecyclableQuantity;
    return (
      typeof actual === "number" &&
      typeof recyclable === "number" &&
      typeof nonRecyclable === "number" &&
      actual >= 0 &&
      recyclable >= 0 &&
      nonRecyclable >= 0 &&
      Math.abs(recyclable + nonRecyclable - actual) <= 0.0001
    );
  });
};

export const isPaymentSuccessful = (request: CollectionRequest): boolean => request.paymentStatus === "PAID";

export const formatRequestItemLine = (item: RequestItem): string => {
  const name = item.wasteCategory?.name ?? "Category";
  return `${name} (${item.quantity} ${item.unit})`;
};

export const summarizeRequestItems = (request: CollectionRequest, max = 2): string => {
  const items = request.items ?? [];
  if (items.length === 0) return request.wasteCategory?.name ?? request.wasteDetails ?? "";
  const names = items.map((i) => i.wasteCategory?.name ?? "Category");
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return rest > 0 ? `${shown.join(", ")} +${rest} more` : shown.join(", ");
};