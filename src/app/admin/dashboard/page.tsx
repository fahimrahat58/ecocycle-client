"use client";

import { useCallback } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/admin-shell";
import { ErrorState, StatusBadge } from "@/components/customer/feedback";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getAdminAnalytics, type AdminAnalytics } from "@/lib/admin-api";
import { COLLECTION_STATUSES } from "@/lib/customer-api";
import {
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
} from "@/lib/request-display";

const EMPTY_ANALYTICS: AdminAnalytics = {
  summary: {
    totalRequests: 0,
    completedRequests: 0,
    collectedRequests: 0,
    paidRequests: 0,
    totalRevenue: 0,
    totalOperators: 0,
    activeCategories: 0,
  },
  statusBreakdown: COLLECTION_STATUSES.map((status) => ({ status, count: 0 })),
  monthlyRequests: [],
  categoryBreakdown: [],
  paymentBreakdown: [],
};

export default function AdminDashboardPage() {
  const { call, session, isAdmin } = useAdminApi();
  const userId = session?.user?.id ?? "anonymous";

  const loadAnalytics = useCallback(async (): Promise<AdminAnalytics> => {
    return getAdminAnalytics(call);
  }, [call]);

  const { state, refetch } = useCustomerResource<AdminAnalytics>(
    `admin-analytics:${userId}`,
    loadAnalytics,
    isAdmin,
  );
  const analytics =
    state.status === "success" && state.data ? state.data : EMPTY_ANALYTICS;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const cards = [
    {
      title: "Total collection requests",
      value: analytics.summary.totalRequests,
      color: "bg-gray-100 text-gray-700",
      icon: "📦",
    },
    {
      title: "Collected requests",
      value: analytics.summary.collectedRequests,
      color: "bg-green-50 text-green-700",
      icon: "♻️",
    },
    {
      title: "Completed requests",
      value: analytics.summary.completedRequests,
      color: "bg-emerald-50 text-emerald-700",
      icon: "✅",
    },
    {
      title: "Paid requests",
      value: analytics.summary.paidRequests,
      color: "bg-teal-50 text-teal-700",
      icon: "💳",
    },
    {
      title: "Total revenue",
      value: formatAmount(analytics.summary.totalRevenue),
      color: "bg-purple-50 text-purple-700",
      icon: "🧾",
    },
    {
      title: "Total operators",
      value: analytics.summary.totalOperators,
      color: "bg-violet-50 text-violet-700",
      icon: "👷",
    },
    {
      title: "Active waste categories",
      value: analytics.summary.activeCategories,
      color: "bg-lime-50 text-lime-700",
      icon: "♻️",
    },
  ];

  return (
    <AdminShell
      title={`Welcome, ${session?.user?.name || "there"}!`}
      description="Manage categories, operators, requests, and payment monitoring."
      actions={
        <>
          <Link
            href="/admin/dashboard/requests"
            className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
          >
            View requests
          </Link>
          <Link
            href="/admin/dashboard/payments"
            className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            View payments
          </Link>
        </>
      }
    >
      <section className="mb-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-gray-900">My profile</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm text-gray-500">Full name</p>
            <p className="font-medium text-gray-800">
              {session?.user?.name || "—"}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Email address</p>
            <p className="font-medium text-gray-800">
              {session?.user?.email || "—"}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Account role</p>
            <p className="font-medium text-green-700">Admin</p>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Overview</h2>
            <p className="mt-1 text-sm text-gray-500">
              Real-time counts from the admin analytics API.
            </p>
          </div>
          {!loading && !error && (
            <button
              type="button"
              onClick={() => void refetch()}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Refresh
            </button>
          )}
        </div>

        {error ? (
          <ErrorState message={error} onRetry={() => void refetch()} />
        ) : loading ? (
          <div role="status" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card) => (
              <div
                key={card.title}
                className="animate-pulse rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <div className="h-4 w-2/3 rounded bg-gray-200" />
                <div className="mt-6 h-8 w-1/2 rounded bg-gray-100" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm text-gray-500">{card.title}</p>
                  <span className={`rounded-xl p-3 ${card.color}`}>
                    {card.icon}
                  </span>
                </div>
                <h3 className="mt-4 text-3xl font-bold text-gray-900">
                  {card.value}
                </h3>
              </div>
            ))}
          </div>
        )}
      </section>

      {!error && !loading && (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">Request status</h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {analytics.statusBreakdown.map((entry) => (
                <StatusBadge
                  key={entry.status}
                  label={`${formatCollectionStatus(entry.status)}: ${entry.count}`}
                  tone={collectionStatusTone(entry.status)}
                />
              ))}
            </div>

            <h3 className="mt-6 font-semibold text-gray-900">Last six months</h3>
            <ul className="mt-3 space-y-2">
              {analytics.monthlyRequests.length === 0 ? (
                <li className="text-sm text-gray-500">No monthly data yet.</li>
              ) : (
                analytics.monthlyRequests.map((entry) => (
                  <li
                    key={entry.month}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-gray-600">{entry.month}</span>
                    <span className="font-semibold text-gray-900">
                      {entry.count}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">Payment status</h2>
            <ul className="mt-4 space-y-2">
              {analytics.paymentBreakdown.length === 0 ? (
                <li className="text-sm text-gray-500">No payment data yet.</li>
              ) : (
                analytics.paymentBreakdown.map((entry) => (
                  <li
                    key={entry.status}
                    className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3 text-sm"
                  >
                    <span className="text-gray-700">
                      {entry.status.replaceAll("_", " ")} ({entry.count})
                    </span>
                    <span className="font-semibold text-gray-900">
                      {formatAmount(entry.amount)}
                    </span>
                  </li>
                ))
              )}
            </ul>

            <h3 className="mt-6 font-semibold text-gray-900">
              Top categories
            </h3>
            <ul className="mt-3 space-y-2">
              {analytics.categoryBreakdown.length === 0 ? (
                <li className="text-sm text-gray-500">No category data yet.</li>
              ) : (
                analytics.categoryBreakdown.map((entry, index) => (
                  <li
                    key={`${entry.categoryId ?? "unknown"}-${index}`}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="text-gray-700">{entry.categoryName}</span>
                    <span className="font-semibold text-gray-900">
                      {entry.requestCount} · {formatAmount(entry.collectedWeight)}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>
      )}

      <section className="mt-8 rounded-2xl border border-blue-200 bg-blue-50 p-6 text-sm text-blue-900">
        <h2 className="font-semibold">Data source</h2>
        <p className="mt-2">
          Analytics are loaded from <code>GET /api/admin/analytics</code> using
          MongoDB request, payment, user, and category records. Request and
          payment pages continue to use the existing admin endpoints.
        </p>
      </section>
    </AdminShell>
  );
}
