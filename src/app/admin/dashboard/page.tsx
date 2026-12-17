"use client";

import { useCallback } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/customer/feedback";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { listAdminCategories, listAdminOperators } from "@/lib/admin-api";

interface AdminStats {
  totalOperators: number;
  totalActiveCategories: number;
}

const EMPTY: AdminStats = { totalOperators: 0, totalActiveCategories: 0 };

export default function AdminDashboardPage() {
  const { call, session, isAdmin } = useAdminApi();
  const userId = session?.user?.id ?? "anonymous";

  const load = useCallback(async (): Promise<AdminStats> => {
    const [operators, categories] = await Promise.all([
      listAdminOperators(call, { page: 1, limit: 1 }),
      listAdminCategories(call, { page: 1, limit: 1, status: "active" }),
    ]);
    return {
      totalOperators: operators.pagination.total,
      totalActiveCategories: categories.pagination.total,
    };
  }, [call]);

  const { state, refetch } = useCustomerResource<AdminStats>(
    `admin-overview:${userId}`,
    load,
    isAdmin,
  );
  const stats = state.status === "success" && state.data ? state.data : EMPTY;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const availableCards = [
    { title: "Total operators", value: String(stats.totalOperators), color: "bg-blue-50 text-blue-700", icon: "👷" },
    { title: "Total active waste categories", value: String(stats.totalActiveCategories), color: "bg-green-50 text-green-700", icon: "🗂️" },
  ];

  const blockedCards = [
    "Total collection requests",
    "Pending requests",
    "Assigned requests",
    "In-progress requests",
    "Collected requests",
    "Paid requests",
  ];

  return (
    <AdminShell
      title={`Welcome, ${session?.user?.name || "there"}!`}
      description="Manage categories, operators, and operational workflows."
      actions={
        <>
          <Link href="/admin/dashboard/categories/new" className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800">New category</Link>
          <Link href="/admin/dashboard/operators" className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">View operators</Link>
        </>
      }
    >
      <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-gray-900">My profile</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><p className="text-sm text-gray-500">Full name</p><p className="font-medium text-gray-800">{session?.user?.name || "—"}</p></div>
          <div><p className="text-sm text-gray-500">Email address</p><p className="font-medium text-gray-800">{session?.user?.email || "—"}</p></div>
          <div><p className="text-sm text-gray-500">Account role</p><p className="font-medium text-green-700">Admin</p></div>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold text-gray-900">Overview</h2>
          {!loading && !error && (
            <button type="button" onClick={() => void refetch()} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">Refresh</button>
          )}
        </div>

        {error ? (
          <ErrorState message={error} onRetry={() => void refetch()} />
        ) : loading ? (
          <div role="status" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[...availableCards, ...blockedCards.map((title) => ({ title }))].map((card) => (
              <div key={card.title} className="animate-pulse rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="h-4 w-2/3 rounded bg-gray-200" />
                <div className="mt-6 h-8 w-1/2 rounded bg-gray-100" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {availableCards.map((stat) => (
              <div key={stat.title} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-500">{stat.title}</p>
                  <span className={`rounded-xl p-3 ${stat.color}`}>{stat.icon}</span>
                </div>
                <h3 className="mt-4 text-3xl font-bold text-gray-900">{stat.value}</h3>
              </div>
            ))}
            {blockedCards.map((title) => (
              <div key={title} className="rounded-2xl border border-amber-200 bg-amber-50 p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-amber-800">{title}</p>
                  <span className="rounded-xl bg-white p-3 text-amber-700">⚠️</span>
                </div>
                <p className="mt-4 text-sm font-semibold text-amber-900">Unavailable</p>
                <p className="mt-2 text-xs text-amber-800">No admin collection-request list/detail endpoint exists to compute this safely.</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 rounded-2xl border border-blue-200 bg-blue-50 p-6 text-sm text-blue-900">
        <h2 className="font-semibold">Backend capability note</h2>
        <p className="mt-2">This admin UI uses only existing backend endpoints. Request/payment overview counts, admin request listing/details, and payment monitoring are blocked because there is no admin collection-request list/detail endpoint and no admin payment list endpoint. Existing admin endpoints used here: <code>GET /api/admin/operators</code> and <code>GET /api/admin/categories</code>.</p>
      </section>
    </AdminShell>
  );
}
