"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { listCustomerRequests, COLLECTION_STATUSES, type CollectionStatus } from "@/lib/customer-api";
import { collectionStatusTone, formatAmount, formatCollectionStatus, formatDate, formatPaymentStatus, paymentStatusTone, summarizeRequestItems } from "@/lib/request-display";
import { TableWrap, Th, Td, PrimaryLink } from "@/components/ui/primitives";

const FILTERS: Array<{ label: string; value: "ALL" | CollectionStatus }> = [
  { label: "All", value: "ALL" },
  ...COLLECTION_STATUSES.map((s) => ({ label: formatCollectionStatus(s), value: s })),
];

export default function MyRequestsPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const [statusFilter, setStatusFilter] = useState<"ALL" | CollectionStatus>("ALL");
  const [page, setPage] = useState(1);

  const loadRequests = useCallback(async () => {
    return listCustomerRequests(call, { page, limit: 10, status: statusFilter === "ALL" ? undefined : statusFilter });
  }, [call, page, statusFilter]);

  const { state, refetch } = useCustomerResource(`customer-requests:${session?.user?.id ?? "anon"}:${statusFilter}:${page}`, loadRequests, isCustomer);
  const requests = useMemo(() => (state.status === "success" ? state.data?.collectionRequests ?? [] : []), [state]);
  const pagination = state.status === "success" ? state.data?.pagination ?? null : null;

  return (
    <DashboardShell
      title="My Requests"
      description="View and track all your waste collection requests."
      actions={<PrimaryLink href="/dashboard/requests/new">New request</PrimaryLink>}
    >
      <div className="eco-card mb-5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <label htmlFor="status-filter" className="block text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Filter by status</label>
            <select id="status-filter" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as "ALL" | CollectionStatus); setPage(1); }}
              className="mt-2 w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] sm:w-64">
              {FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>
          </div>
          {pagination && <p className="text-sm text-[var(--muted)]">Total: <span className="font-semibold text-[var(--foreground)]">{pagination.total}</span> requests</p>}
        </div>
      </div>

      {state.status === "loading" && <LoadingState label="Loading your requests..." />}
      {state.status === "error" && <ErrorState message={state.error ?? "Unable to load requests."} onRetry={() => void refetch()} />}
      {state.status === "success" && requests.length === 0 && (
        <EmptyState title="No requests found" description={statusFilter === "ALL" ? "You haven't submitted any collection requests yet." : "No requests match this status filter."}
          action={statusFilter === "ALL" ? <PrimaryLink href="/dashboard/requests/new">Create your first request</PrimaryLink> : <button type="button" onClick={() => setStatusFilter("ALL")} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Clear filter</button>} />
      )}

      {state.status === "success" && requests.length > 0 && (
        <>
          <TableWrap>
            <table className="min-w-full divide-y divide-[var(--border)]">
              <thead className="bg-[var(--surface-muted)]">
                <tr><Th>Request</Th><Th>Categories</Th><Th>Status</Th><Th>Payment</Th><Th>Amount</Th><Th>Created</Th><Th className="text-right">Action</Th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] bg-white">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-[#fafdfb]">
                    <Td><p className="font-medium text-[var(--foreground)]">{r.serviceArea?.name ?? "Collection request"}</p><p className="mt-0.5 text-xs text-[var(--muted)]">#{r.id.slice(-8).toUpperCase()}</p></Td>
                    <Td className="max-w-[220px]"><p className="truncate text-sm text-gray-700">{summarizeRequestItems(r, 2) || "—"}</p></Td>
                    <Td><StatusBadge label={formatCollectionStatus(r.collectionStatus)} tone={collectionStatusTone(r.collectionStatus)} /></Td>
                    <Td><StatusBadge label={formatPaymentStatus(r.paymentStatus)} tone={paymentStatusTone(r.paymentStatus)} /></Td>
                    <Td className="whitespace-nowrap">{formatAmount(r.finalAmount ?? r.estimatedAmount)}</Td>
                    <Td className="whitespace-nowrap">{formatDate(r.createdAt)}</Td>
                    <Td className="text-right"><Link href={`/dashboard/requests/${r.id}`} className="text-sm font-semibold text-[var(--primary)] hover:underline">View details</Link></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>

          {pagination && pagination.totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between gap-4">
              <p className="text-sm text-[var(--muted)]">Page {pagination.page} of {pagination.totalPages}</p>
              <div className="flex gap-2">
                <button type="button" disabled={!pagination.hasPrevious} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-50">Previous</button>
                <button type="button" disabled={!pagination.hasNext} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-50">Next</button>
              </div>
            </div>
          )}
        </>
      )}
    </DashboardShell>
  );
}