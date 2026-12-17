import Link from "next/link";
import type { CollectionRequest } from "@/lib/customer-api";
import {
  canCancelRequest,
  canPayRequest,
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
  formatDate,
  formatPaymentStatus,
  paymentStatusTone,
} from "@/lib/request-display";
import CancelRequestButton from "./cancel-request-button";
import PayNowButton from "./pay-now-button";
import { StatusBadge } from "./feedback";

interface RequestCardProps {
  request: CollectionRequest;
  onCancelled?: (request: CollectionRequest) => void;
}

export default function RequestCard({
  request,
  onCancelled,
}: RequestCardProps) {
  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs text-gray-500">Request ID</p>
          <p className="break-all font-mono text-sm font-semibold text-gray-800">
            {request.id}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <StatusBadge
            label={formatCollectionStatus(request.collectionStatus)}
            tone={collectionStatusTone(request.collectionStatus)}
          />
          <StatusBadge
            label={formatPaymentStatus(request.paymentStatus)}
            tone={paymentStatusTone(request.paymentStatus)}
          />
        </div>
      </div>

      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <dt className="text-gray-500">Waste category</dt>
          <dd className="mt-1 font-medium text-gray-800">
            {request.wasteCategory?.name ?? "Category unavailable"}
          </dd>
        </div>

        <div>
          <dt className="text-gray-500">Service area</dt>
          <dd className="mt-1 font-medium text-gray-800">
            {request.serviceArea?.name ?? "Not specified"}
            {request.serviceArea?.description ? (
              <span className="text-gray-500"> ({request.serviceArea.description})</span>
            ) : null}
          </dd>
        </div>

        <div>
          <dt className="text-gray-500">Collection address</dt>
          <dd className="mt-1 font-medium text-gray-800">
            {request.pickupAddress}
          </dd>
        </div>

        <div>
          <dt className="text-gray-500">Created</dt>
          <dd className="mt-1 font-medium text-gray-800">
            {formatDate(request.createdAt)}
          </dd>
        </div>

        <div>
          <dt className="text-gray-500">Final amount</dt>
          <dd className="mt-1 font-medium text-gray-800">
            {formatAmount(request.finalAmount)}
          </dd>
        </div>

        <div>
          <dt className="text-gray-500">Quantity</dt>
          <dd className="mt-1 font-medium text-gray-800">
            {request.quantity} {request.unit}
          </dd>
        </div>
      </dl>

      <p className="mt-4 line-clamp-2 text-sm text-gray-600">
        {request.wasteDetails}
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t pt-5">
        <Link
          href={`/dashboard/requests/${request.id}`}
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
        >
          View details
        </Link>

        {canPayRequest(request) && <PayNowButton requestId={request.id} />}

        {canCancelRequest(request) && (
          <CancelRequestButton
            requestId={request.id}
            onCancelled={onCancelled}
          />
        )}
      </div>
    </article>
  );
}
