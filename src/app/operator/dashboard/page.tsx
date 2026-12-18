"use client";

import { useCallback } from "react";
import Link from "next/link";
import OperatorShell from "@/components/operator/operator-shell";
import { ErrorState, StatusBadge } from "@/components/customer/feedback";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getOperatorAnalytics, type OperatorAnalytics } from "@/lib/operator-api";
import {
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
} from "@/lib/request-display";

const EMPTY_ANALYTICS: OperatorAnalytics = {
  summary: {
    totalAssignments: 0,
    completedAssignments: 0,
    collectedAssignments: 0,
    inProgressAssignments: 0,
    totalCollectedWeight: 0,
  },
  statusBreakdown: [],
  monthlyAssignments: [],
  categoryBreakdown: [],
};

export default function OperatorDashboardPage() {
  const { call, session, isOperator } = useOperatorApi();
  const userId = session?.user?.id ?? "anonymous";

  const loadAnalytics = useCallback(async (): Promise<OperatorAnalytics> => {
    return getOperatorAnalytics(call);
  }, [call]);

  const { state, refetch } = useCustomerResource<OperatorAnalytics>(
    `operator-analytics:${userId}`,
    loadAnalytics,
    isOperator,
  );
  const analytics =
    state.status === "success" && state.data ? state.data : EMPTY_ANALYTICS;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const cards = [
    {
      title: "Total assigned",
      value: analytics.summary.totalAssignments,
      icon: "📦",
      color: "bg-blue-50 text-blue-700",
    },
    {
      title: "In progress",
      value: analytics.summary.inProgressAssignments,
      icon: "🚚",
      color: "bg-indigo-50 text-indigo-700",
    },
    {
      title: "Collected",
      value: analytics.summary.collectedAssignments,
      icon: "♻️",
      color: "bg-green-50 text-green-700",
    },
    {
      title: "Completed",
      value: analytics.summary.completedAssignments,
      icon: "✅",
      color: "bg-emerald-50 text-emerald-700",
    },
    {
      title: "Collected weight",
      value: formatAmount(analytics.summary.totalCollectedWeight),
      icon: "⚖️",
      color: "bg-amber-50 text-amber-700",
    },
  ];

  return (
    <OperatorShell
      title={`Welcome, ${session?.user?.name || "there"}!`}
      description="View your assignments and update collection progress."
      actions={
        <Link
          href="/operator/dashboard/requests"
          className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
        >
          View assigned requests
        </Link>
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
            <p className="font-medium text-green-700">Operator</p>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              Assignment overview
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Calculated only from requests assigned to you.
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
          <div role="status" className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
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
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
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
              <p className="mt-4 text-sm text-gray-500">
                No assignment data yet.
              </p>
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
              Assignments by month
            </h3>
            {analytics.monthlyAssignments.length === 0 ? (
              <p className="mt-2 text-sm text-gray-500">
                No monthly activity yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {analytics.monthlyAssignments.map((entry) => (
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
            <h2 className="text-lg font-bold text-gray-900">
              Category breakdown
            </h2>
            {analytics.categoryBreakdown.length === 0 ? (
              <p className="mt-4 text-sm text-gray-500">
                No collected categories yet.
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
                      {entry.assignmentCount ?? entry.requestCount ?? 0} assignment(s) ·{" "}
                      {formatAmount(entry.collectedWeight)} collected
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </OperatorShell>
  );
}
