"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import OperatorShell from "@/components/operator/operator-shell";
import { ErrorState, LoadingState } from "@/components/customer/feedback";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getOperatorAnalytics, type OperatorAnalytics } from "@/lib/operator-api";
import { formatAmount, formatCollectionStatus } from "@/lib/request-display";
import { StatCard, SectionCard, MiniEmpty, PrimaryLink } from "@/components/ui/primitives";
import { Icons } from "@/components/ui/icons";
import { SimpleBarChart, SimpleDonutChart, ChartLegend, CHART_COLORS } from "@/components/charts/simple-charts";

export default function OperatorDashboardPage() {
  const { call, session, isOperator } = useOperatorApi();
  const userId = session?.user?.id ?? "anonymous";
  const loadAnalytics = useCallback(async (): Promise<OperatorAnalytics> => getOperatorAnalytics(call), [call]);
  const { state, refetch } = useCustomerResource<OperatorAnalytics>(`operator-analytics:${userId}`, loadAnalytics, isOperator);
  const analytics = state.status === "success" ? state.data : null;
  const firstName = session?.user?.name?.trim().split(/\s+/)[0] || "Operator";

  const statusData = useMemo(() => (analytics?.statusBreakdown ?? []).filter((s) => s.count > 0).map((s) => ({ name: formatCollectionStatus(s.status), value: s.count })), [analytics]);
  const monthlyData = useMemo(() => (analytics?.monthlyAssignments ?? []).map((m) => ({ month: m.month, assignments: m.count })), [analytics]);
  const categoryData = useMemo(() => (analytics?.categoryBreakdown ?? []).slice(0, 6).map((c) => ({ name: c.categoryName, count: c.assignmentCount ?? c.requestCount ?? 0 })), [analytics]);
  const weightData = useMemo(() => (analytics?.categoryBreakdown ?? []).filter((c) => c.collectedWeight > 0).map((c) => ({ name: c.categoryName, weight: c.collectedWeight })), [analytics]);

  return (
    <OperatorShell title={`Welcome, ${firstName}`} description="Track your assigned collections and keep pickup progress up to date." actions={<PrimaryLink href="/operator/requests">View assignments</PrimaryLink>}>
      {state.status === "loading" && <div className="mb-6"><LoadingState label="Loading dashboard analytics..." /></div>}
      {state.status === "error" && <div className="mb-6"><ErrorState message={state.error ?? "Unable to load analytics."} onRetry={() => void refetch()} /></div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total assigned" value={analytics?.summary.totalAssignments ?? "—"} icon={<Icons.list size={20} />} tone="green" />
        <StatCard label="New assigned" value={analytics?.summary.newAssignments ?? "—"} icon={<Icons.clipboard size={20} />} tone="amber" />
        <StatCard label="Scheduled pickups" value={analytics?.summary.scheduledAssignments ?? "—"} icon={<Icons.truck size={20} />} tone="blue" />
        <StatCard label="In progress" value={analytics?.summary.inProgressAssignments ?? "—"} icon={<Icons.truck size={20} />} tone="amber" />
        <StatCard label="Collected" value={analytics?.summary.collectedAssignments ?? "—"} icon={<Icons.checkCircle size={20} />} tone="blue" />
        <StatCard label="Completed" value={analytics?.summary.completedAssignments ?? "—"} icon={<Icons.checkCircle size={20} />} tone="green" />
        <StatCard label="Collected weight" value={analytics ? formatAmount(analytics.summary.totalCollectedWeight) : "—"} icon={<Icons.recycle size={20} />} tone="slate" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SectionCard title="Assignment status" description="Your assignments by current collection status.">
          {statusData.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
              <SimpleDonutChart data={statusData} nameKey="name" valueKey="value" />
              <ChartLegend items={statusData.map((d, i) => ({ label: `${d.name} (${d.value})`, color: CHART_COLORS[i % CHART_COLORS.length] }))} />
            </div>
          ) : <MiniEmpty title="No assignment data yet" description="Status distribution will appear when you have assignments." />}
        </SectionCard>

        <SectionCard title="Monthly assignments" description="Assignments recorded over recent months.">
          {monthlyData.length > 0 ? <SimpleBarChart data={monthlyData} xKey="month" yKey="assignments" color="#1f7a55" /> : <MiniEmpty title="No monthly data yet" description="Monthly assignment trends will appear here." />}
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SectionCard title="Collected by category" description="Categories in your assigned work (by request count).">
          {categoryData.length > 0 ? <SimpleBarChart data={categoryData} xKey="name" yKey="count" color="#2f6f95" /> : <MiniEmpty title="No category data yet" description="Category breakdown will appear when assignments include categories." />}
        </SectionCard>

        <SectionCard
          title="Collected weight by category"
          description={analytics ? `Total collected weight: ${formatAmount(analytics.summary.totalCollectedWeight)} kg` : "Total collected weight from your recorded quantities."}
        >
          {weightData.length > 0 ? <SimpleBarChart data={weightData} xKey="name" yKey="weight" color="#6b7f3a" /> : <MiniEmpty title="No collected weight yet" description="Weight by category will appear after waste collection is recorded." />}
        </SectionCard>
      </div>

      <div className="mt-6">
        <SectionCard title="Quick actions" description="Jump to your common tasks.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { href: "/operator/requests", icon: <Icons.clipboard size={18} />, title: "View assigned requests", desc: "See details, schedule pickups, and update progress." },
              { href: "/operator/recycling", icon: <Icons.recycle size={18} />, title: "Record recycling", desc: "Process paid collections and mark requests completed." },
              { href: "/operator/dashboard/notifications", icon: <Icons.bell size={18} />, title: "Notifications", desc: "Check updates about assignments and workflow." },
            ].map((a) => (
              <Link key={a.href} href={a.href} className="flex items-start gap-3 rounded-xl border border-[var(--border)] p-4 hover:bg-[var(--surface-muted)]">
                <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">{a.icon}</span>
                <div><p className="text-sm font-semibold text-[var(--foreground)]">{a.title}</p><p className="mt-0.5 text-xs leading-5 text-[var(--muted)]">{a.desc}</p></div>
              </Link>
            ))}
          </div>
        </SectionCard>
      </div>
    </OperatorShell>
  );
}