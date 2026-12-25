"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, StatusBadge } from "@/components/customer/feedback";
import { TableSkeleton } from "@/components/ui/skeletons";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { PaginationBar } from "@/components/ui/pagination-bar";
import {
  listAdminCollectionRequests,
  type AdminCollectionRequestListData,
} from "@/lib/admin-api";
import { COLLECTION_STATUSES, REQUEST_PAYMENT_STATUSES, type CollectionStatus, type RequestPaymentStatus } from "@/lib/customer-api";
import {
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
  formatDate,
  formatPaymentStatus,
  formatRequestNumber,
  formatWeight,
  paymentStatusTone,
} from "@/lib/request-display";

type StatusFilter = CollectionStatus | "all";
type PaymentFilter = RequestPaymentStatus | "all";

export default function AdminRequestsPage() {
  const { call, session, isAdmin } = useAdminApi();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [collectionStatus, setCollectionStatus] = useState<StatusFilter>("all");
  const [paymentStatus, setPaymentStatus] = useState<PaymentFilter>("all");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");

  const load = useCallback(async (): Promise<AdminCollectionRequestListData> => {
    return listAdminCollectionRequests(call, {
      page,
      limit,
      search: search || undefined,
      collectionStatus: collectionStatus === "all" ? undefined : collectionStatus,
      paymentStatus: paymentStatus === "all" ? undefined : paymentStatus,
      sort,
    });
  }, [call, page, limit, search, collectionStatus, paymentStatus, sort]);

  const { state, refetch } = useCustomerResource<AdminCollectionRequestListData>(
    `admin-requests:${session?.user?.id ?? "anon"}:${page}:${limit}:${search}:${collectionStatus}:${paymentStatus}:${sort}`,
    load,
    isAdmin,
  );
  const data = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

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
    setSort("newest");
    setPage(1);
  };

  return (
    <AdminShell
      title="Collection requests"
      description="Review and manage raw-material pickup requests across the platform. Open a request to see full details and take authorized actions."
    >
      <div className="mb-6 rounded-2xl border border-[var(--border)] bg-white p-4 lg:p-5">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_auto_auto_auto] xl:items-end">
          <form onSubmit={onSearch} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="req-search" className="mb-1 block text-sm font-medium text-gray-700">Search</label>
              <input id="req-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
                placeholder="Request number, customer, operator, address or request ID" />
            </div>
            <button type="submit" className="shrink-0 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Search</button>
            <button type="button" onClick={resetFilters} className="shrink-0 rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--muted)] hover:bg-[var(--surface-muted)]">Reset</button>
          </form>
          <div>
            <label htmlFor="req-status" className="mb-1 block text-sm font-medium text-gray-700">Collection status</label>
            <select id="req-status" value={collectionStatus} onChange={(e) => { setCollectionStatus(e.target.value as StatusFilter); setPage(1); }}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
              <option value="all">All</option>
              {COLLECTION_STATUSES.map((s) => <option key={s} value={s}>{formatCollectionStatus(s)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="req-pay" className="mb-1 block text-sm font-medium text-gray-700">Payment status</label>
            <select id="req-pay" value={paymentStatus} onChange={(e) => { setPaymentStatus(e.target.value as PaymentFilter); setPage(1); }}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
              <option value="all">All</option>
              {REQUEST_PAYMENT_STATUSES.map((s) => <option key={s} value={s}>{formatPaymentStatus(s)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="req-sort" className="mb-1 block text-sm font-medium text-gray-700">Sort</label>
            <select id="req-sort" value={sort} onChange={(e) => { setSort(e.target.value as "newest" | "oldest"); setPage(1); }}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
          <span>
            {search || collectionStatus !== "all" || paymentStatus !== "all"
              ? `Filtered view${search ? ` · search "${search}"` : ""}${collectionStatus !== "all" ? ` · ${formatCollectionStatus(collectionStatus)}` : ""}${paymentStatus !== "all" ? ` · payment ${formatPaymentStatus(paymentStatus)}` : ""}`
              : "Showing all requests"}
          </span>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : loading ? (
        <TableSkeleton rows={8} columns={6} label="Loading requests" />
      ) : !data || data.collectionRequests.length === 0 ? (
        <EmptyState title="No collection requests found" description="Try adjusting search or filters." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
          {/* Desktop: compact fixed table, fits content width (no horizontal scroll) */}
          <div className="hidden xl:block">
            <table className="w-full min-w-0 table-fixed border-collapse text-sm">
              <thead className="bg-[var(--surface-muted)] text-left text-[11px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                <tr>
                  <th className="w-[12%] px-2 py-3 font-semibold">Request</th>
                  <th className="w-[17%] px-2 py-3 font-semibold">Customer</th>
                  <th className="w-[20%] px-2 py-3 font-semibold">Waste / Pickup</th>
                  <th className="w-[15%] px-2 py-3 font-semibold">Weights / Fee</th>
                  <th className="w-[13%] px-2 py-3 font-semibold">Status</th>
                  <th className="w-[12%] px-2 py-3 font-semibold">Operator</th>
                  <th className="w-[11%] px-2 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {data.collectionRequests.map((r) => {
                  const categories = r.itemSummary && r.itemSummary.length > 0
                    ? r.itemSummary
                    : r.wasteCategory
                      ? [{ categoryName: r.wasteCategory.name, categoryImageUrl: r.wasteCategory.imageUrl ?? null, quantity: r.quantity, unit: r.unit, estimatedWeight: null, actualCollectedWeight: null }]
                      : [];
                  const categoryLabel = categories.map((c) => c.categoryName).join(", ");
                  return (
                    <tr key={r.id} className="align-top transition-colors hover:bg-[#fafdfb]">
                      <td className="min-w-0 overflow-hidden px-2 py-3">
                        <p className="truncate font-mono text-[12px] font-semibold leading-5 text-[var(--foreground)]" title={formatRequestNumber(r.id)}>{formatRequestNumber(r.id)}</p>
                        <p className="mt-1 text-[11px] leading-4 text-[var(--muted)]">{formatDate(r.createdAt)}</p>
                      </td>
                      <td className="min-w-0 overflow-hidden px-2 py-3">
                        <p className="truncate text-[13px] font-medium text-[var(--foreground)]" title={r.customer?.name ?? "Unknown customer"}>{r.customer?.name ?? "Unknown customer"}</p>
                        <p className="mt-0.5 truncate text-[11px] leading-4 text-[var(--muted)]" title={r.customer?.email ?? "-"}>{r.customer?.email ?? "-"}</p>
                      </td>
                      <td className="min-w-0 overflow-hidden px-2 py-3">
                        <p className="truncate text-xs font-medium text-gray-800" title={categoryLabel || "-"}>{categoryLabel || "-"}</p>
                        <p className="mt-1 line-clamp-2 break-words text-[11px] leading-4 text-[var(--muted)]" title={r.pickupAddress}>{r.pickupAddress}</p>
                        <p className="mt-1 truncate text-[11px] leading-4 text-[var(--muted)]" title={r.serviceArea?.name ?? "Area not specified"}>{r.serviceArea?.name ?? "Area not specified"}</p>
                      </td>
                      <td className="min-w-0 overflow-hidden px-2 py-3 text-[11px] leading-4">
                        <p className="truncate text-gray-700" title={`Est: ${r.estimatedWeight !== null && r.estimatedWeight !== undefined ? formatWeight(r.estimatedWeight) : "-"} / ${formatAmount(r.estimatedAmount)}`}>
                          <span className="text-[var(--muted)]">Est:</span> {r.estimatedWeight !== null && r.estimatedWeight !== undefined ? formatWeight(r.estimatedWeight) : "-"} / {formatAmount(r.estimatedAmount)}
                        </p>
                        <p className={`mt-1 truncate ${r.finalAmount !== null && r.finalAmount !== undefined ? "font-semibold text-[var(--foreground)]" : "text-[var(--muted)]"}`} title={r.finalAmount !== null && r.finalAmount !== undefined ? `Final: ${formatAmount(r.finalAmount)}` : "Final: Pending"}>
                          <span className="font-normal text-[var(--muted)]">Final:</span> {r.finalAmount !== null && r.finalAmount !== undefined ? formatAmount(r.finalAmount) : "Pending"}
                        </p>
                      </td>
                      <td className="min-w-0 overflow-hidden px-2 py-3">
                        <div className="flex min-w-0 max-w-full flex-col items-start gap-1.5">
                          <div className="min-w-0 max-w-full"><StatusBadge label={formatCollectionStatus(r.collectionStatus)} tone={collectionStatusTone(r.collectionStatus)} /></div>
                          <div className="min-w-0 max-w-full"><StatusBadge label={formatPaymentStatus(r.paymentStatus)} tone={paymentStatusTone(r.paymentStatus)} /></div>
                        </div>
                      </td>
                      <td className="min-w-0 overflow-hidden px-2 py-3 text-xs">
                        {r.assignedOperator ? (
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[var(--foreground)]" title={r.assignedOperator.name}>{r.assignedOperator.name}</p>
                            <p className="mt-0.5 truncate text-[11px] leading-4 text-[var(--muted)]" title={r.assignedOperator.email}>{r.assignedOperator.email}</p>
                          </div>
                        ) : (
                          <span className="inline-flex max-w-full rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                            <span className="truncate">Unassigned</span>
                          </span>
                        )}
                      </td>
                      <td className="min-w-0 px-2 py-3 text-right align-top">
                        <Link
                          href={`/admin/dashboard/requests/${r.id}`}
                          aria-label={`View details for request ${formatRequestNumber(r.id)}`}
                          className="inline-flex max-w-full items-center justify-center whitespace-nowrap rounded-lg border border-[var(--primary)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                        >
                          View Details
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 p-4 xl:hidden">
            {data.collectionRequests.map((r) => {
              const categories = r.itemSummary && r.itemSummary.length > 0
                ? r.itemSummary
                : r.wasteCategory
                  ? [{ categoryName: r.wasteCategory.name, categoryImageUrl: r.wasteCategory.imageUrl ?? null, quantity: r.quantity, unit: r.unit, estimatedWeight: null, actualCollectedWeight: null }]
                  : [];
              return (
                <article key={r.id} className="min-w-0 rounded-2xl border border-[var(--border)] bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-sm font-semibold text-[var(--foreground)]" title={formatRequestNumber(r.id)}>{formatRequestNumber(r.id)}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--muted)]">Requested {formatDate(r.createdAt)}</p>
                    </div>
                    <Link
                      href={`/admin/dashboard/requests/${r.id}`}
                      aria-label={`View details for request ${formatRequestNumber(r.id)}`}
                      className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-[var(--primary)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                    >
                      View Details
                    </Link>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <StatusBadge label={formatCollectionStatus(r.collectionStatus)} tone={collectionStatusTone(r.collectionStatus)} />
                    <StatusBadge label={formatPaymentStatus(r.paymentStatus)} tone={paymentStatusTone(r.paymentStatus)} />
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <div className="col-span-2"><dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">Customer</dt><dd className="text-gray-800">{r.customer?.name ?? "Unknown"} <span className="block text-[11px] text-[var(--muted)]">{r.customer?.email ?? "-"}</span></dd></div>
                    <div className="col-span-2"><dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">Pickup address</dt><dd className="text-gray-800">{r.pickupAddress}</dd></div>
                    <div><dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">Preferred pickup</dt><dd className="text-gray-800">{formatDate(r.preferredPickupDate)} · {r.preferredPickupTime}</dd></div>
                    <div><dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">Final amount</dt><dd className="text-gray-800">{r.finalAmount !== null && r.finalAmount !== undefined ? formatAmount(r.finalAmount) : "Pending"}</dd></div>
                    <div className="col-span-2"><dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">Waste categories</dt><dd className="mt-0.5 flex flex-wrap gap-1">{categories.length > 0 ? categories.map((c, i) => (<span key={`${r.id}-mcat-${i}`} className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-medium text-gray-700">{c.categoryName}</span>)) : "—"}</dd></div>
                    <div className="col-span-2"><dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--muted)]">Assigned operator</dt><dd className="text-gray-800">{r.assignedOperator ? `${r.assignedOperator.name} (${r.assignedOperator.email})` : "Unassigned"}</dd></div>
                  </dl>
                </article>
              );
            })}
          </div>

          <PaginationBar
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            total={data.pagination.total}
            limit={limit}
            onPageChange={(p) => setPage(p)}
            onLimitChange={(n) => { setLimit(n); setPage(1); }}
            itemLabel="requests"
          />
        </div>
      )}
    </AdminShell>
  );
}



