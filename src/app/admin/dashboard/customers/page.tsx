"use client";

import { useCallback, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, StatusBadge } from "@/components/customer/feedback";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { TableSkeleton } from "@/components/ui/skeletons";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import {
  listAdminCustomers,
  type AdminCustomerListParams,
  type CustomerListData,
} from "@/lib/admin-api";
import { formatAmount, formatDate } from "@/lib/request-display";

type StatusFilter = NonNullable<AdminCustomerListParams["status"]>;
type SortOption = NonNullable<AdminCustomerListParams["sort"]>;

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name_asc", label: "Name A–Z" },
  { value: "name_desc", label: "Name Z–A" },
  { value: "requests_desc", label: "Most requests" },
  { value: "requests_asc", label: "Fewest requests" },
];

export default function AdminCustomersPage() {
  const { call, session, isAdmin } = useAdminApi();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortOption>("newest");

  const load = useCallback(
    async (): Promise<CustomerListData> =>
      listAdminCustomers(call, {
        page,
        limit,
        search: search || undefined,
        status,
        sort,
      }),
    [call, page, limit, search, status, sort],
  );

  const { state, refetch } = useCustomerResource<CustomerListData>(
    `admin-customers:${session?.user?.id ?? "anon"}:${page}:${limit}:${search}:${status}:${sort}`,
    load,
    isAdmin,
  );
  const data = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const onSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  return (
    <AdminShell
      title="Customers"
      description="Search, filter, sort, and review customer accounts and their collection activity."
    >
      <form
        onSubmit={onSearch}
        className="mb-6 grid gap-4 rounded-2xl border border-[var(--border)] bg-white p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_180px_200px_auto] lg:items-end"
      >
        <div>
          <label htmlFor="customer-search" className="mb-1 block text-sm font-medium text-gray-700">
            Search
          </label>
          <input
            id="customer-search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            maxLength={100}
            placeholder="Name, email, or phone"
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
          />
        </div>
        <div>
          <label htmlFor="customer-status" className="mb-1 block text-sm font-medium text-gray-700">
            Account status
          </label>
          <select
            id="customer-status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as StatusFilter);
              setPage(1);
            }}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div>
          <label htmlFor="customer-sort" className="mb-1 block text-sm font-medium text-gray-700">
            Sort by
          </label>
          <select
            id="customer-sort"
            value={sort}
            onChange={(event) => {
              setSort(event.target.value as SortOption);
              setPage(1);
            }}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
        >
          Search
        </button>
      </form>

      {data && !loading && !error && (
        <p className="mb-4 text-sm text-[var(--muted)]">
          {data.pagination.total} customer{data.pagination.total === 1 ? "" : "s"} found
        </p>
      )}

      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : loading ? (
        <TableSkeleton rows={8} columns={5} label="Loading customers" />
      ) : !data || data.customers.length === 0 ? (
        <EmptyState
          title="No customers found"
          description="No customer accounts match the current search or filter."
        />
      ) : (
        <>
          <div className="eco-card hidden overflow-x-auto overflow-hidden lg:block">
            <table className="min-w-full divide-y divide-[var(--border)] text-sm">
              <thead className="bg-[var(--surface-muted)] text-left text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Contact</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Requests</th>
                  <th className="px-4 py-3 font-semibold">Total paid</th>
                  <th className="px-4 py-3 font-semibold">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {data.customers.map((customer) => (
                  <tr key={customer.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <UserAvatar name={customer.name} image={customer.image} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[var(--foreground)]">{customer.name}</p>
                          <p className="font-mono text-xs text-[var(--muted)]">{customer.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      <p className="break-all">{customer.email}</p>
                      {customer.phoneNumber ? (
                        <p className="text-xs text-[var(--muted)]">{customer.phoneNumber}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        label={customer.isActive ? "Active" : "Inactive"}
                        tone={
                          customer.isActive
                            ? "bg-[#e7f3ec] text-[#1f7a55]"
                            : "bg-gray-100 text-[var(--muted)]"
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {customer.stats.totalRequests}
                      <span className="text-xs text-[var(--muted)]">
                        {" "}
                        ({customer.stats.completedRequests} completed)
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{formatAmount(customer.stats.totalPaid)}</td>
                    <td className="px-4 py-3 text-gray-700">
                      {customer.createdAt ? formatDate(customer.createdAt) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 lg:hidden">
            {data.customers.map((customer) => (
              <article
                key={customer.id}
                className="rounded-2xl border border-[var(--border)] bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <UserAvatar name={customer.name} image={customer.image} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[var(--foreground)]">{customer.name}</p>
                      <p className="truncate text-xs text-[var(--muted)]">{customer.email}</p>
                    </div>
                  </div>
                  <StatusBadge
                    label={customer.isActive ? "Active" : "Inactive"}
                    tone={
                      customer.isActive
                        ? "bg-[#e7f3ec] text-[#1f7a55]"
                        : "bg-gray-100 text-[var(--muted)]"
                    }
                  />
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-[var(--muted)]">Requests</dt>
                    <dd className="font-semibold text-[var(--foreground)]">
                      {customer.stats.totalRequests}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--muted)]">Completed</dt>
                    <dd className="font-semibold text-[var(--foreground)]">
                      {customer.stats.completedRequests}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--muted)]">Total paid</dt>
                    <dd className="font-semibold text-[var(--foreground)]">
                      {formatAmount(customer.stats.totalPaid)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[var(--muted)]">Joined</dt>
                    <dd className="font-semibold text-[var(--foreground)]">
                      {customer.createdAt ? formatDate(customer.createdAt) : "—"}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>

          <PaginationBar
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            total={data.pagination.total}
            limit={limit}
            onPageChange={(nextPage) => setPage(nextPage)}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setPage(1);
            }}
            itemLabel="customers"
          />
        </>
      )}
    </AdminShell>
  );
}
