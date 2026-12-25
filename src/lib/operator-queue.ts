import type { OperatorAssignment } from "./operator-api";

/**
 * Whether a request is waiting for recycling/processing work (step 7):
 * - The request is PAID with verified payment (status PAID + paymentStatus PAID).
 * - It has itemized categories, every category has a recorded actual collected weight.
 * - At least one category is still unprocessed.
 */
export const isReadyForRecycling = (request: OperatorAssignment): boolean => {
  if (request.collectionStatus !== "PAID" || request.paymentStatus !== "PAID") return false;
  const items = request.items ?? [];
  if (items.length === 0) return false;
  if (items.some((item) => item.actualCollectedWeight === null)) return false;
  return items.some((item) => item.processingStatus !== "PROCESSED");
};
