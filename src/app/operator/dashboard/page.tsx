"use client";

import { useCallback } from "react";
import Link from "next/link";
import OperatorShell from "@/components/operator/operator-shell";
import { ErrorState } from "@/components/customer/feedback";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { listOperatorAssignments } from "@/lib/operator-api";
import type { CollectionStatus } from "@/lib/customer-api";

interface OperatorStats {
  total: number;
  assigned: number;
  inProgress: number;
  collected: number;
}

const EMPTY_STATS: OperatorStats = {
  total: 0,
  assigned: 0,
  inProgress: 0,
  collected: 0,
};

export default function OperatorDashboardPage() {
  const { call, session, isOperator } = useOperatorApi();
  const userId = session?.user?.id ?? "anonymous";

  const loadStats = useCallback(async (): Promise<OperatorStats> => {
    const count = async (status?: CollectionStatus) => {
      const result = await listOperatorAssignments(call, {
        page: 1,
        limit: 1,
        status,
      });
      return result.pagination.total;
    };

    const [total, assigned, inProgress, collected] = await Promise.all([
      count(),
      count("ASSIGNED"),
      count("IN_PROGRESS"),
      count("COLLECTED"),
    ]);

    return { total, assigned, inProgress, collected };
  }, [call]);

  const { state, refetch } = useCustomerResource<OperatorStats>(
    `operator-dashboard-stats:${userId}`,
    loadStats,
    isOperator,
  );
  const stats = state.status === "success" && state.data ? state.data : EMPTY_STATS;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const statCards = [
    {
      title: "Total assigned",
      value: String(stats.total),
      icon: "📦",
      color: "bg-blue-50 text-blue-700",
    },
    {
      title: "Assigned requests",
      value: String(stats.assigned),
      icon: "🧾",
      color: "bg-amber-50 text-amber-700",
    },
    {
      title: "In-progress requests",
      value: String(stats.inProgress),
      icon: "🚚",
      color: "bg-indigo-50 text-indigo-700",
    },
    {
      title: "Collected requests",
      value: String(stats.collected),
      icon: "♻️",
      color: "bg-green-50 text-green-700",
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
            <p className="font-medium text-gray-800">{session?.user?.name || "—"}</p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Email address</p>
            <p className="font-medium text-gray-800">{session?.user?.email || "—"}</p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Account role</p>
            <p className="font-medium text-green-700">Operator</p>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold text-gray-900">Assignment overview</h2>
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
            {statCards.map((stat) => (
              <div
                key={stat.title}
                className="animate-pulse rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <div className="h-4 w-2/3 rounded bg-gray-200" />
                <div className="mt-6 h-8 w-1/2 rounded bg-gray-100" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {statCards.map((stat) => (
              <div
                key={stat.title}
                className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-500">{stat.title}</p>
                  <span className={`rounded-xl p-3 ${stat.color}`}>{stat.icon}</span>
                </div>

                <h3 className="mt-4 text-3xl font-bold text-gray-900">{stat.value}</h3>
              </div>
            ))}
          </div>
        )}
      </section>
    </OperatorShell>
  );
}
