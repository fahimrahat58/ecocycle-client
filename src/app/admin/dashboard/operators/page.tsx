"use client";

import { useCallback, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, LoadingState } from "@/components/customer/feedback";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { listAdminOperators, type OperatorListData } from "@/lib/admin-api";

export default function AdminOperatorsPage() {
  const { call, session, isAdmin } = useAdminApi();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(
    async (): Promise<OperatorListData> => listAdminOperators(call, { page, limit: 10, search: search || undefined }),
    [call, page, search],
  );

  const { state, refetch } = useCustomerResource<OperatorListData>(
    `admin-operators:${session?.user?.id ?? "anon"}:${page}:${search}`,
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

  return (
    <AdminShell title="Operators" description="View operators available for assignment. Assignment actions are blocked because there is no admin collection-request list/detail endpoint.">
      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <form onSubmit={onSearch} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="op-search" className="mb-1 block text-sm font-medium text-gray-700">Search by name</label>
            <input id="op-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100" placeholder="Operator name" />
          </div>
          <button type="submit" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">Search</button>
        </form>
        {data && !loading && !error && <p className="text-sm text-gray-500">{data.pagination.total} operator{data.pagination.total === 1 ? "" : "s"} Â· Page {data.pagination.page} of {data.pagination.totalPages}</p>}
      </div>

      <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-semibold">Assignment/reassignment blocked</p>
        <p className="mt-1">The backend exposes <code>POST /api/admin/collection-requests/:id/assign</code> and <code>/reassign</code>, but there is no admin endpoint to list or view collection requests to select a target request. To avoid inventing data or contracts, this page provides operator lookup only.</p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : loading ? (
        <div role="status" className="space-y-4"><LoadingState label="Loading operators..." /><LoadingState label="Loading operators..." /></div>
      ) : !data || data.operators.length === 0 ? (
        <EmptyState title="No operators found" description="No operators match the current search." />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50 text-left text-gray-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Operator ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.operators.map((op) => (
                  <tr key={op.id}>
                    <td className="px-4 py-3 font-medium text-gray-900">{op.name}</td>
                    <td className="px-4 py-3 text-gray-700">{op.email}</td>
                    <td className="px-4 py-3 text-gray-700">{op.role}</td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-600">{op.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(data.pagination.hasPrevious || data.pagination.hasNext) && (
            <nav aria-label="Operator pagination" className="mt-6 flex items-center justify-center gap-4">
              <button type="button" onClick={() => setPage((c) => Math.max(1, c - 1))} disabled={!data.pagination.hasPrevious}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
              <span className="text-sm text-gray-600">{data.pagination.page} / {data.pagination.totalPages}</span>
              <button type="button" onClick={() => setPage((c) => c + 1)} disabled={!data.pagination.hasNext}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50">Next</button>
            </nav>
          )}
        </>
      )}
    </AdminShell>
  );
}

