"use client";

import { useCallback } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/customer/feedback";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getAdminDashboardStats, type AdminDashboardStats } from "@/lib/admin-api";

const EMPTY: AdminDashboardStats = {
  totalCollectionRequests: 0,
  pendingRequests: 0,
  assignedRequests: 0,
  inProgressRequests: 0,
  collectedRequests: 0,
  paidRequests: 0,
  paidPayments: 0,
  totalOperators: 0,
  activeWasteCategories: 0,
};

export default function AdminDashboardPage() {
  const { call, session, isAdmin } = useAdminApi();
  const userId = session?.user?.id ?? "anonymous";

  const load = useCallback(async (): Promise<AdminDashboardStats> => {
    return getAdminDashboardStats(call);
  }, [call]);

  const { state, refetch } = useCustomerResource<AdminDashboardStats>(
    `admin-overview:${userId}`,
    load,
    isAdmin,
  );
  const stats = state.status === "success" && state.data ? state.data : EMPTY;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const cards = [
    { title: "Total collection requests", value: stats.totalCollectionRequests, color: "bg-gray-100 text-gray-700", icon: "📦" },
    { title: "Pending requests", value: stats.pendingRequests, color: "bg-amber-50 text-amber-700", icon: "⏳" },
    { title: "Assigned requests", value: stats.assignedRequests, color: "bg-blue-50 text-blue-700", icon: "🧭" },
    { title: "In-progress requests", value: stats.inProgressRequests, color: "bg-indigo-50 text-indigo-700", icon: "🚚" },
    { title: "Collected requests", value: stats.collectedRequests, color: "bg-green-50 text-green-700", icon: "✅" },
    { title: "Paid requests", value: stats.paidRequests, color: "bg-emerald-50 text-emerald-700", icon: "💳" },
    { title: "Paid payments (records)", value: stats.paidPayments, color: "bg-teal-50 text-teal-700", icon: "🧾" },
    { title: "Total operators", value: stats.totalOperators, color: "bg-violet-50 text-violet-700", icon: "👷" },
    { title: "Active waste categories", value: stats.activeWasteCategories, color: "bg-lime-50 text-lime-700", icon: "♻️" },
  ];

  return (
    <AdminShell
      title={`Welcome, ${session?.user?.name || "there"}!`}
      description="Manage categories, operators, requests, and payment monitoring."
      actions={
        <>
          <Link href="/admin/dashboard/requests" className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800">View requests</Link>
          <Link href="/admin/dashboard/payments" className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">View payments</Link>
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
          <div>
            <h2 className="text-xl font-bold text-gray-900">Overview</h2>
            <p className="mt-1 text-sm text-gray-500">Real-time counts from the admin stats API.</p>
          </div>
          {!loading && !error && (
            <button type="button" onClick={() => void refetch()} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">Refresh</button>
          )}
        </div>

        {error ? (
          <ErrorState message={error} onRetry={() => void refetch()} />
        ) : loading ? (
          <div role="status" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card) => (
              <div key={card.title} className="animate-pulse rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="h-4 w-2/3 rounded bg-gray-200" />
                <div className="mt-6 h-8 w-1/2 rounded bg-gray-100" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((stat) => (
              <div key={stat.title} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-gray-500">{stat.title}</p>
                  <span className={`rounded-xl p-3 ${stat.color}`}>{stat.icon}</span>
                </div>
                <h3 className="mt-4 text-3xl font-bold text-gray-900">{stat.value}</h3>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 rounded-2xl border border-blue-200 bg-blue-50 p-6 text-sm text-blue-900">
        <h2 className="font-semibold">Data source</h2>
        <p className="mt-2">Overview counts are loaded from <code>GET /api/admin/dashboard/stats</code>. Request and payment pages use admin read endpoints and existing admin action endpoints only. No Stripe secrets or payment IDs are displayed.</p>
      </section>
    </AdminShell>
  );
}
