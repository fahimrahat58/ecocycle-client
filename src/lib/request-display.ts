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

// Client-side visibility only. The backend always re-checks these rules.
// Pre-collection statuses match the assignment (REQUESTED/APPROVED/SCHEDULED)
// plus this codebase's PENDING/ASSIGNED aliases.
const CANCELLABLE_STATUSES = new Set<CollectionStatus>([
  "PENDING",
  "REQUESTED",
  "APPROVED",
  "ASSIGNED",
  "SCHEDULED",
]);

export const canCancelRequest = (request: CollectionRequest): boolean =>
  CANCELLABLE_STATUSES.has(request.collectionStatus);

export const canPayRequest = (request: CollectionRequest): boolean =>
  (request.collectionStatus === "COLLECTED" || request.collectionStatus === "AWAITING_PAYMENT") &&
  typeof request.finalAmount === "number" && Number.isFinite(request.finalAmount) && request.finalAmount > 0 &&
  request.paymentStatus !== "PAID" && request.paymentStatus !== "PENDING";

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