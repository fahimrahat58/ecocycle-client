"use client";

import { useCallback } from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { ErrorState } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import {
  listCustomerRequests,
  type CollectionStatus,
} from "@/lib/customer-api";

interface DashboardStats {
  total: number;
  pending: number;
  assigned: number;
  inProgress: number;
  collected: number;
}

const EMPTY_STATS: DashboardStats = {
  total: 0,
  pending: 0,
  assigned: 0,
  inProgress: 0,
  collected: 0,
};

export default function CustomerDashboardPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const userId = session?.user?.id ?? "anonymous";

  const loadStats = useCallback(async (): Promise<DashboardStats> => {
    const count = async (status?: CollectionStatus) => {
      const result = await listCustomerRequests(call, {
        page: 1,
        limit: 1,
        status,
      });
      return result.pagination.total;
    };

    const [total, pending, assigned, inProgress, collected] =
      await Promise.all([
        count(),
        count("PENDING"),
        count("ASSIGNED"),
        count("IN_PROGRESS"),
        count("COLLECTED"),
      ]);

    return { total, pending, assigned, inProgress, collected };
  }, [call]);

  const { state, refetch } = useCustomerResource<DashboardStats>(
    `customer-dashboard-stats:${userId}`,
    loadStats,
    isCustomer,
  );
  const stats = state.status === "success" && state.data ? state.data : EMPTY_STATS;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const statCards = [
    {
      title: "Total requests",
      value: String(stats.total),
      icon: "📦",
      color: "bg-blue-50 text-blue-700",
      note: undefined,
    },
    {
      title: "Pending requests",
      value: String(stats.pending),
      icon: "⏳",
      color: "bg-amber-50 text-amber-700",
      note: undefined,
    },
    {
      title: "Assigned requests",
      value: String(stats.assigned),
      icon: "🧑‍🔧",
      color: "bg-indigo-50 text-indigo-700",
      note: undefined,
    },
    {
      title: "In-progress requests",
      value: String(stats.inProgress),
      icon: "🚚",
      color: "bg-cyan-50 text-cyan-700",
      note: undefined,
    },
    {
      title: "Collected requests",
      value: String(stats.collected),
      icon: "♻️",
      color: "bg-green-50 text-green-700",
      note: undefined,
    },
    {
      title: "Paid requests",
      value: "—",
      icon: "💳",
      color: "bg-purple-50 text-purple-700",
      note: "Payment status is not exposed by the current API.",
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
        <h2 className="text-lg font-bold text-gray-900">My Profile</h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-sm text-gray-500">Full Name</p>
            <p className="font-medium text-gray-800">
              {session?.user?.name || "—"}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Email Address</p>
            <p className="font-medium text-gray-800">
              {session?.user?.email || "—"}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Account Role</p>
            <p className="font-medium text-green-700">Customer</p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-5 text-xl font-bold text-gray-900">My Activities</h2>

        {error ? (
          <ErrorState message={error} onRetry={() => void refetch()} />
        ) : loading ? (
          <div
            role="status"
            className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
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
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {statCards.map((stat) => (
              <div
                key={stat.title}
                className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-500">{stat.title}</p>
                  <span className={`rounded-xl p-3 ${stat.color}`}>
                    {stat.icon}
                  </span>
                </div>

                <h3 className="mt-4 text-3xl font-bold text-gray-900">
                  {stat.value}
                </h3>

                {stat.note && (
                  <p className="mt-2 text-xs text-gray-500">{stat.note}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 rounded-2xl bg-green-700 p-8 text-white">
        <div className="max-w-xl">
          <h2 className="text-2xl font-bold">Ready to recycle?</h2>

          <p className="mt-2 text-green-100">
            Schedule a waste collection request and help make your community
            cleaner.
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
