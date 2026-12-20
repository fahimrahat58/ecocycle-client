"use client";

import Link from "next/link";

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
    <AdminShell title="Operators" description="View operator accounts available for request assignment and management.">
      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <form onSubmit={onSearch} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="op-search" className="mb-1 block text-sm font-medium text-gray-700">Search by name</label>
            <input id="op-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" placeholder="Operator name" />
          </div>
          <button type="submit" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Search</button>
        </form>
        {data && !loading && !error && <p className="text-sm text-[var(--muted)]">{data.pagination.total} operator{data.pagination.total === 1 ? "" : "s"} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Page {data.pagination.page} of {data.pagination.totalPages}</p>}
      </div>

      <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-900">
        <p className="font-semibold">How assignment works</p>
        <p className="mt-1">To assign or reassign an operator, open a request from the <Link href="/admin/dashboard/requests" className="font-semibold underline">Collection requests</Link> page and use the assignment controls. This page provides operator lookup.</p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : loading ? (
        <div role="status" className="space-y-4"><LoadingState label="Loading operators..." /><LoadingState label="Loading operators..." /></div>
      ) : !data || data.operators.length === 0 ? (
        <EmptyState title="No operators found" description="No operators match the current search." />
      ) : (
        <>
          <div className="overflow-x-auto eco-card overflow-hidden">
            <table className="min-w-full divide-y divide-[var(--border)] text-sm">
              <thead className="bg-[var(--surface-muted)] text-left text-[var(--muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Operator ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {data.operators.map((op) => (
                  <tr key={op.id}>
                    <td className="px-4 py-3 font-medium text-[var(--foreground)]">{op.name}</td>
                    <td className="px-4 py-3 text-gray-700">{op.email}</td>
                    <td className="px-4 py-3 text-gray-700">{op.role}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--muted)]">{op.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(data.pagination.hasPrevious || data.pagination.hasNext) && (
            <nav aria-label="Operator pagination" className="mt-6 flex items-center justify-center gap-4">
              <button type="button" onClick={() => setPage((c) => Math.max(1, c - 1))} disabled={!data.pagination.hasPrevious}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
              <span className="text-sm text-[var(--muted)]">{data.pagination.page} / {data.pagination.totalPages}</span>
              <button type="button" onClick={() => setPage((c) => c + 1)} disabled={!data.pagination.hasNext}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50">Next</button>
            </nav>
          )}
        </>
      )}
    </AdminShell>
  );
}

