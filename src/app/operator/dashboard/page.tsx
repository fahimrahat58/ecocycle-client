"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import OperatorShell from "@/components/operator/operator-shell";
import { ErrorState } from "@/components/customer/feedback";
import { ChartCardSkeleton, StatGridSkeleton } from "@/components/ui/skeletons";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getOperatorAnalytics, type OperatorAnalytics } from "@/lib/operator-api";
import { formatCollectionStatus, formatWeight } from "@/lib/request-display";
import { StatCard, SectionCard, MiniEmpty, PrimaryLink } from "@/components/ui/primitives";
import { Icons } from "@/components/ui/icons";
import { SimpleBarChart, SimpleDonutChart, ChartLegend, CHART_COLORS } from "@/components/charts/simple-charts";

export default function OperatorDashboardPage() {
  const { call, session, isOperator } = useOperatorApi();
  const userId = session?.user?.id ?? "anonymous";
  const loadAnalytics = useCallback(async (): Promise<OperatorAnalytics> => getOperatorAnalytics(call), [call]);
  const { state, refetch } = useCustomerResource<OperatorAnalytics>(`operator-analytics:${userId}`, loadAnalytics, isOperator, true);
  const analytics = state.status === "success" ? state.data : null;
  const firstName = session?.user?.name?.trim().split(/\s+/)[0] || "Operator";

  const statusData = useMemo(() => (analytics?.statusBreakdown ?? []).filter((s) => s.count > 0).map((s) => ({ name: formatCollectionStatus(s.status), value: s.count })), [analytics]);
  const monthlyData = useMemo(() => (analytics?.monthlyAssignments ?? []).map((m) => ({ month: m.month, assignments: m.count })), [analytics]);
  const categoryData = useMemo(() => (analytics?.categoryBreakdown ?? []).slice(0, 6).map((c) => ({ name: c.categoryName, count: c.assignmentCount ?? c.requestCount ?? 0 })), [analytics]);
  const weightData = useMemo(() => (analytics?.categoryBreakdown ?? []).filter((c) => c.collectedWeight > 0).map((c) => ({ name: c.categoryName, weight: c.collectedWeight })), [analytics]);
  const monthlyWasteData = useMemo(() => (analytics?.monthlyWasteCollected ?? []).map((m) => ({ month: m.month, collected: m.amount })), [analytics]);
  const areaRows = useMemo(() => analytics?.areaBreakdown ?? [], [analytics]);
  const areaData = useMemo(() => areaRows.slice(0, 6).map((a) => ({ name: a.areaName, collected: a.collectedWeight })), [areaRows]);
  const centerRows = analytics?.recyclingCenterPerformance ?? [];

  return (
    <OperatorShell title={`Welcome, ${firstName}`} description="Track your assigned collections and keep pickup progress up to date." actions={<PrimaryLink href="/operator/requests">View assignments</PrimaryLink>}>
      {state.status === "loading" && (
        <div className="space-y-6">
          <StatGridSkeleton count={9} columns="sm:grid-cols-2 xl:grid-cols-3" label="Loading dashboard analytics" />
          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCardSkeleton label="Loading assignment status chart" />
            <ChartCardSkeleton label="Loading monthly assignments chart" />
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCardSkeleton label="Loading collected by category chart" />
            <ChartCardSkeleton label="Loading collected weight chart" />
          </div>
        </div>
      )}
      {state.status === "error" && <div className="mb-6"><ErrorState message={state.error ?? "Unable to load analytics."} onRetry={() => void refetch()} /></div>}

      {state.status !== "loading" && (
      <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total assigned" value={analytics?.summary.totalAssignments ?? "—"} icon={<Icons.list size={20} />} tone="green" />
        <StatCard label="Awaiting schedule (approved)" value={analytics?.summary.newAssignments ?? "—"} icon={<Icons.clipboard size={20} />} tone="amber" />
        <StatCard label="Scheduled pickups" value={analytics?.summary.scheduledAssignments ?? "—"} icon={<Icons.truck size={20} />} tone="blue" />
        <StatCard label="Collected / payment stage" value={analytics?.summary.collectedAssignments ?? "—"} icon={<Icons.checkCircle size={20} />} tone="blue" />
        <StatCard label="Awaiting payment" value={analytics?.summary.awaitingPaymentAssignments ?? "—"} icon={<Icons.wallet size={20} />} tone="amber" />
        <StatCard label="Paid / ready to process" value={analytics?.summary.paidAssignments ?? "—"} icon={<Icons.wallet size={20} />} tone="blue" />
        <StatCard label="Completed" value={analytics?.summary.completedAssignments ?? "—"} icon={<Icons.checkCircle size={20} />} tone="green" />
        <StatCard label="Total collected waste (kg)" value={analytics ? formatWeight(analytics.summary.totalCollectedWeight) : "—"} icon={<Icons.recycle size={20} />} tone="slate" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SectionCard title="Assignment status" description="Your assignments by current collection status.">
          {statusData.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <SimpleDonutChart data={statusData} nameKey="name" valueKey="value" />
              <ChartLegend items={statusData.map((d, i) => ({ label: `${d.name} (${d.value})`, color: CHART_COLORS[i % CHART_COLORS.length] }))} />
            </div>
          ) : <MiniEmpty title="No assignment data yet" description="Status distribution will appear when you have assignments." />}
        </SectionCard>

        <SectionCard title="Monthly assignments" description="Assignments recorded over recent months.">
          {monthlyData.some((d) => d.assignments > 0) ? <SimpleBarChart data={monthlyData} xKey="month" yKey="assignments" color={CHART_COLORS[0]} /> : <MiniEmpty title="No monthly data yet" description="Monthly assignment trends will appear here." />}
        </SectionCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SectionCard title="Collected by category" description="Categories in your assigned work (by request count).">
          {categoryData.length > 0 ? <SimpleBarChart data={categoryData} xKey="name" yKey="count" color={CHART_COLORS[3]} longLabels /> : <MiniEmpty title="No category data yet" description="Category breakdown will appear when assignments include categories." />}
        </SectionCard>

        <SectionCard
          title="Collected weight by category"
          description={analytics ? `Total collected weight: ${formatWeight(analytics.summary.totalCollectedWeight)}` : "Total collected weight from your recorded quantities."}
        >
          {weightData.length > 0 ? <SimpleBarChart data={weightData} xKey="name" yKey="weight" color={CHART_COLORS[4]} longLabels /> : <MiniEmpty title="No collected weight yet" description="Weight by category will appear after waste collection is recorded." />}
        </SectionCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SectionCard title="Monthly waste collected" description="Actual collected weight by collection date.">
          {monthlyWasteData.some((d) => d.collected > 0) ? <SimpleBarChart data={monthlyWasteData} xKey="month" yKey="collected" color={CHART_COLORS[1]} /> : <MiniEmpty title="No monthly waste data yet" description="Monthly totals appear after you record actual collected weights." />}
        </SectionCard>

        <SectionCard title="Area-wise collection statistics" description="Collected weight per service area for your assignments.">
          {areaData.length > 0 ? <SimpleBarChart data={areaData} xKey="name" yKey="collected" color={CHART_COLORS[5]} longLabels /> : <MiniEmpty title="No area data yet" description="Area-wise statistics appear once your assignments include service areas." />}
        </SectionCard>
      </div>

      {centerRows.length > 0 && (
        <div className="mt-6">
          <SectionCard title="Recycling center performance" description="Processing results you recorded per recycling center.">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[var(--border)] text-sm">
                <thead className="bg-[var(--surface-muted)] text-left text-[var(--muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Recycling center</th>
                    <th className="px-4 py-3 font-semibold">Items</th>
                    <th className="px-4 py-3 font-semibold">Recycled</th>
                    <th className="px-4 py-3 font-semibold">Non-recyclable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] bg-white">
                  {centerRows.slice(0, 8).map((center) => (
                    <tr key={center.centerName}>
                      <td className="px-4 py-3 font-medium text-[var(--foreground)]">{center.centerName}</td>
                      <td className="px-4 py-3">{center.processedItems}</td>
                      <td className="px-4 py-3">{formatWeight(center.recycledQuantity)}</td>
                      <td className="px-4 py-3">{formatWeight(center.nonRecyclableQuantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      )}
      </>
      )}

      <div className="mt-6">
        <SectionCard title="Quick actions" description="Jump to your common tasks.">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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