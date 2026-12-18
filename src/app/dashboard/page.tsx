"use client";

import { useCallback } from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { ErrorState, StatusBadge } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import {
  getCustomerAnalytics,
  type CollectionStatus,
  type CustomerAnalytics,
} from "@/lib/customer-api";
import {
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
} from "@/lib/request-display";

const EMPTY_ANALYTICS: CustomerAnalytics = {
  summary: {
    totalRequests: 0,
    completedRequests: 0,
    pendingRequests: 0,
    totalPaid: 0,
    totalRecycled: 0,
    totalNonRecyclable: 0,
  },
  statusBreakdown: [],
  monthlyRequests: [],
  categoryBreakdown: [],
};

export default function CustomerDashboardPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const userId = session?.user?.id ?? "anonymous";

  const loadAnalytics = useCallback(async (): Promise<CustomerAnalytics> => {
    return getCustomerAnalytics(call);
  }, [call]);

  const { state, refetch } = useCustomerResource<CustomerAnalytics>(
    `customer-dashboard-analytics:${userId}`,
    loadAnalytics,
    isCustomer,
  );
  const analytics =
    state.status === "success" && state.data ? state.data : EMPTY_ANALYTICS;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const statusCount = (status: CollectionStatus): number =>
    analytics.statusBreakdown.find((entry) => entry.status === status)?.count ?? 0;

  const cards = [
    {
      title: "Total requests",
      value: analytics.summary.totalRequests,
      icon: "📦",
      color: "bg-blue-50 text-blue-700",
    },
    {
      title: "Pending requests",
      value: analytics.summary.pendingRequests,
      icon: "⏳",
      color: "bg-amber-50 text-amber-700",
    },
    {
      title: "Assigned requests",
      value: statusCount("ASSIGNED"),
      icon: "🧑‍🔧",
      color: "bg-indigo-50 text-indigo-700",
    },
    {
      title: "In-progress requests",
      value: statusCount("IN_PROGRESS"),
      icon: "🚚",
      color: "bg-cyan-50 text-cyan-700",
    },
    {
      title: "Collected requests",
      value: statusCount("COLLECTED"),
      icon: "♻️",
      color: "bg-green-50 text-green-700",
    },
    {
      title: "Completed requests",
      value: analytics.summary.completedRequests,
      icon: "✅",
      color: "bg-emerald-50 text-emerald-700",
    },
    {
      title: "Total paid",
      value: formatAmount(analytics.summary.totalPaid),
      icon: "💳",
      color: "bg-purple-50 text-purple-700",
    },
    {
      title: "Recycled quantity",
      value: formatAmount(analytics.summary.totalRecycled),
      icon: "🌱",
      color: "bg-lime-50 text-lime-700",
    },
  ];

  return (
    <DashboardShell
      title={`Welcome, ${session?.user?.name || "there"}!`}
      description="Manage your waste collection and recycling activities."
      actions={
        <>
          <Link
            href="/dashboard/requests/new"
            className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
          >
            New request
          </Link>
          <Link
            href="/dashboard/requests"
            className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            My requests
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
            <p className="font-medium text-green-700">Customer</p>
          </div>
        </div>

        <Link
          href="/dashboard/profile"
          className="mt-5 inline-block text-sm font-semibold text-green-700 hover:underline"
        >
          View profile details →
        </Link>
      </section>

      <section>
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">My activities</h2>
            <p className="mt-1 text-sm text-gray-500">
              Counts are calculated from your own requests, payments, and
              processing records.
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
          <div
            role="status"
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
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
            <h2 className="text-lg font-bold text-gray-900">Status breakdown</h2>
            {analytics.statusBreakdown.length === 0 ? (
              <p className="mt-4 text-sm text-gray-500">No status data yet.</p>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                {analytics.statusBreakdown.map((entry) => (
                  <StatusBadge
                    key={entry.status}
                    label={`${formatCollectionStatus(entry.status)}: ${entry.count}`}
                    tone={collectionStatusTone(entry.status)}
                  />
                ))}
              </div>
            )}

            <h3 className="mt-6 font-semibold text-gray-900">
              Requests by month
            </h3>
            {analytics.monthlyRequests.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">
                No monthly activity yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {analytics.monthlyRequests.map((entry) => (
                  <li
                    key={entry.month}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-gray-600">{entry.month}</span>
                    <span className="font-semibold text-gray-900">
                      {entry.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900">Category activity</h2>
            {analytics.categoryBreakdown.length === 0 ? (
              <p className="mt-4 text-sm text-gray-500">
                No category activity yet.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {analytics.categoryBreakdown.map((entry, index) => (
                  <div
                    key={`${entry.categoryId ?? "unknown"}-${index}`}
                    className="rounded-xl border border-gray-100 bg-gray-50 p-4"
                  >
                    <p className="font-semibold text-gray-900">
                      {entry.categoryName}
                    </p>
                    <p className="mt-1 text-sm text-gray-600">
                      {entry.requestCount} request
                      {entry.requestCount === 1 ? "" : "s"} · {formatAmount(entry.recycledQuantity)} recycled · {formatAmount(entry.nonRecyclableQuantity)} non-recyclable
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <section className="mt-8 rounded-2xl bg-green-700 p-8 text-white">
        <div className="max-w-xl">
          <h2 className="text-2xl font-bold">Ready to recycle?</h2>

          <p className="mt-2 text-green-100">
            Create a collection request and track it through collection,
            processing, and payment.
          </p>

          <Link
            href="/dashboard/requests/new"
            className="mt-6 inline-block rounded-lg bg-white px-6 py-3 font-semibold text-green-900 hover:bg-green-50"
          >
            Create collection request
          </Link>
        </div>
      </section>
    </DashboardShell>
  );
}
