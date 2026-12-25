"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/admin-shell";
import { ErrorState } from "@/components/customer/feedback";
import { ChartCardSkeleton, StatGridSkeleton } from "@/components/ui/skeletons";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getAdminAnalytics, type AdminAnalytics } from "@/lib/admin-api";
import { formatAmount, formatCollectionStatus } from "@/lib/request-display";
import { StatCard, SectionCard, MiniEmpty, TableWrap, Th, Td, PrimaryLink } from "@/components/ui/primitives";
import { Icons } from "@/components/ui/icons";
import { SimpleBarChart, SimpleDonutChart, ChartLegend, CHART_COLORS } from "@/components/charts/simple-charts";

const formatKg = (value: number) => `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} kg`;

export default function AdminDashboardPage() {
  const { call, session, isAdmin } = useAdminApi();
  const userId = session?.user?.id ?? "anonymous";
  const loadAnalytics = useCallback(async (): Promise<AdminAnalytics> => getAdminAnalytics(call), [call]);
  const { state, refetch } = useCustomerResource<AdminAnalytics>(`admin-analytics:${userId}`, loadAnalytics, isAdmin);
  const analytics = state.status === "success" ? state.data : null;
  const firstName = session?.user?.name?.trim().split(/\s+/)[0] || "Admin";

  const statusData = useMemo(() => (analytics?.statusBreakdown ?? []).filter((s) => s.count > 0).map((s) => ({ name: formatCollectionStatus(s.status), value: s.count })), [analytics]);
  const monthlyData = useMemo(() => (analytics?.monthlyRequests ?? []).map((m) => ({ month: m.month, requests: m.count })), [analytics]);
  const monthlyRevenueData = useMemo(() => (analytics?.monthlyRevenue ?? []).map((m) => ({ month: m.month, revenue: m.amount })), [analytics]);
  const monthlyWasteData = useMemo(() => (analytics?.monthlyWasteCollected ?? []).map((m) => ({ month: m.month, collected: m.amount })), [analytics]);
  const categoryData = useMemo(() => (analytics?.categoryBreakdown ?? []).slice(0, 6).map((c) => ({ name: c.categoryName, count: c.requestCount })), [analytics]);
  const recycledData = useMemo(() => {
    const recycled = analytics?.summary.totalRecycledWaste ?? 0;
    const nonRecyclable = analytics?.summary.totalNonRecyclableWaste ?? 0;
    return [
      { name: "Recycled", value: recycled },
      { name: "Non-recyclable", value: nonRecyclable },
    ].filter((item) => item.value > 0);
  }, [analytics]);
  const paymentLabel = (status: string) => status === 'SUCCEEDED' ? 'Succeeded' : status === 'PENDING' ? 'Pending' : status === 'FAILED' ? 'Failed' : status === 'CANCELLED' ? 'Cancelled' : status;
  const paymentData = useMemo(() => (analytics?.paymentBreakdown ?? []).filter((p) => p.count > 0).map((p) => ({ name: paymentLabel(p.status), value: p.count, amount: p.amount })), [analytics]);
  const areaRows = useMemo(() => analytics?.areaBreakdown ?? [], [analytics]);
  const areaChartData = useMemo(
    () => areaRows.slice(0, 6).map((a) => ({ name: a.areaName, collected: a.collectedWeight })),
    [areaRows],
  );
  const centerRows = analytics?.recyclingCenterPerformance ?? [];

  return (
    <AdminShell title={`Welcome, ${firstName}`} description="Monitor operations, request flow, and platform activity across EcoCycle." actions={<PrimaryLink href="/admin/dashboard/requests">Manage requests</PrimaryLink>}>
      {state.status === "loading" && (
        <div className="space-y-6">
          <StatGridSkeleton count={9} columns="sm:grid-cols-2 xl:grid-cols-4" label="Loading dashboard analytics" />
          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCardSkeleton label="Loading request status chart" />
            <ChartCardSkeleton label="Loading monthly requests chart" />
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <ChartCardSkeleton label="Loading monthly revenue chart" />
            <ChartCardSkeleton label="Loading recycling chart" />
          </div>
          <div className="grid gap-6 xl:grid-cols-3">
            <ChartCardSkeleton label="Loading collected waste chart" />
            <ChartCardSkeleton label="Loading top categories chart" />
            <ChartCardSkeleton label="Loading payment overview" />
          </div>
        </div>
      )}
      {state.status === "error" && <div className="mb-6"><ErrorState message={state.error ?? "Unable to load analytics."} onRetry={() => void refetch()} /></div>}

      {state.status !== "loading" && (
      <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total customers" value={analytics?.summary.totalCustomers ?? "—"} icon={<Icons.users size={20} />} tone="green" />
        <StatCard label="Total operators" value={analytics?.summary.totalOperators ?? "—"} icon={<Icons.users size={20} />} tone="blue" />
        <StatCard label="Total requests" value={analytics?.summary.totalRequests ?? "—"} icon={<Icons.list size={20} />} tone="slate" />
        <StatCard label="Pending requests" value={analytics?.summary.pendingRequests ?? "—"} icon={<Icons.clock size={20} />} tone="amber" />
        <StatCard label="Scheduled pickups" value={analytics?.summary.scheduledRequests ?? "—"} icon={<Icons.calendar size={20} />} tone="green" />
        <StatCard label="Completed requests" value={analytics?.summary.completedRequests ?? "—"} icon={<Icons.checkCircle size={20} />} tone="blue" />
        <StatCard label="Total waste collected" value={analytics ? formatKg(analytics.summary.totalWasteCollected) : "—"} icon={<Icons.recycle size={20} />} tone="slate" />
        <StatCard label="Total recycled waste" value={analytics ? formatKg(analytics.summary.totalRecycledWaste) : "—"} icon={<Icons.leaf size={20} />} tone="green" detail={analytics ? `${formatKg(analytics.summary.totalNonRecyclableWaste)} non-recyclable` : undefined} />
        <StatCard label="Total revenue" value={analytics ? formatAmount(analytics.summary.totalRevenue) : "—"} icon={<Icons.wallet size={20} />} tone="amber" detail={analytics ? `${analytics.summary.paidRequests} paid requests` : undefined} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SectionCard title="Request status breakdown" description="Current distribution of collection requests by status.">
          {statusData.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <SimpleDonutChart data={statusData} nameKey="name" valueKey="value" />
              <ChartLegend items={statusData.map((d, i) => ({ label: `${d.name} (${d.value})`, color: CHART_COLORS[i % CHART_COLORS.length] }))} />
            </div>
          ) : <MiniEmpty title="No status data yet" description="Request status distribution will appear here once requests exist." />}
        </SectionCard>

        <SectionCard title="Monthly requests" description="Request volume over recent months.">
          {monthlyData.some((d) => d.requests > 0) ? <SimpleBarChart data={monthlyData} xKey="month" yKey="requests" color={CHART_COLORS[0]} /> : <MiniEmpty title="No monthly data yet" description="Monthly request trends will appear here once requests exist." />}
        </SectionCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SectionCard title="Monthly revenue" description="Verified successful payment revenue over recent months.">
          {monthlyRevenueData.some((d) => d.revenue > 0) ? <SimpleBarChart data={monthlyRevenueData} xKey="month" yKey="revenue" color={CHART_COLORS[2]} /> : <MiniEmpty title="No revenue data yet" description="Monthly revenue appears after successful payments are recorded." />}
        </SectionCard>

        <SectionCard title="Recycled vs non-recycled waste" description="Processed waste totals from actual collection records.">
          {recycledData.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <SimpleDonutChart data={recycledData} nameKey="name" valueKey="value" />
              <ChartLegend items={recycledData.map((d, i) => ({ label: `${d.name} (${formatKg(d.value)})`, color: CHART_COLORS[i % CHART_COLORS.length] }))} />
            </div>
          ) : <MiniEmpty title="No recycling data yet" description="Recycled and non-recyclable totals appear after operators process collected waste." />}
        </SectionCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <SectionCard title="Monthly waste collected" description="Actual collected weight by request month.">
          {monthlyWasteData.some((d) => d.collected > 0) ? <SimpleBarChart data={monthlyWasteData} xKey="month" yKey="collected" color={CHART_COLORS[1]} /> : <MiniEmpty title="No monthly waste data yet" description="Monthly collection totals appear after operators record actual weights." />}
        </SectionCard>

        <SectionCard title="Waste category distribution" description="Most requested waste categories.">
          {categoryData.length > 0 ? <SimpleBarChart data={categoryData} xKey="name" yKey="count" color={CHART_COLORS[3]} longLabels /> : <MiniEmpty title="No category data yet" description="Category breakdown will appear when requests include categories." />}
        </SectionCard>

        <SectionCard title="Payment overview" description="Payment records by status (real payment data).">
          {paymentData.length > 0 ? (
            <TableWrap>
              <table className="min-w-full divide-y divide-[var(--border)]">
                <thead className="bg-[var(--surface-muted)]"><tr><Th>Status</Th><Th>Count</Th><Th>Amount</Th></tr></thead>
                <tbody className="divide-y divide-[var(--border)] bg-white">
                  {paymentData.map((p) => (
                    <tr key={p.name}><Td className="font-medium text-[var(--foreground)]">{p.name}</Td><Td>{p.value}</Td><Td>{formatAmount(p.amount)}</Td></tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          ) : <MiniEmpty title="No payment data yet" description="Payment totals will appear as payments are recorded." />}
        </SectionCard>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <SectionCard title="Area-wise collection statistics" description="Collected weight and processed totals per service area.">
          {areaRows.length > 0 ? (
            <div className="space-y-5">
              {areaChartData.some((d) => d.collected > 0) && (
                <SimpleBarChart data={areaChartData} xKey="name" yKey="collected" color={CHART_COLORS[5]} longLabels />
              )}
              <TableWrap>
                <table className="min-w-full divide-y divide-[var(--border)]">
                  <thead className="bg-[var(--surface-muted)]"><tr><Th>Area</Th><Th>Requests</Th><Th>Collected</Th><Th>Recycled</Th><Th>Non-recyclable</Th></tr></thead>
                  <tbody className="divide-y divide-[var(--border)] bg-white">
                    {areaRows.slice(0, 8).map((area) => (
                      <tr key={area.areaId ?? "unassigned"}>
                        <Td className="font-medium text-[var(--foreground)]">{area.areaName}</Td>
                        <Td>{area.requestCount}</Td>
                        <Td>{formatKg(area.collectedWeight)}</Td>
                        <Td>{formatKg(area.recycledQuantity)}</Td>
                        <Td>{formatKg(area.nonRecyclableQuantity)}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </div>
          ) : <MiniEmpty title="No area data yet" description="Area-wise statistics appear once requests are linked to service areas." />}
        </SectionCard>

        <SectionCard title="Recycling center performance" description="Processed items and weights recorded per recycling center.">
          {centerRows.length > 0 ? (
            <TableWrap>
              <table className="min-w-full divide-y divide-[var(--border)]">
                <thead className="bg-[var(--surface-muted)]"><tr><Th>Recycling center</Th><Th>Items</Th><Th>Recycled</Th><Th>Non-recyclable</Th></tr></thead>
                <tbody className="divide-y divide-[var(--border)] bg-white">
                  {centerRows.slice(0, 8).map((center) => (
                    <tr key={center.centerName}>
                      <Td className="font-medium text-[var(--foreground)]">{center.centerName}</Td>
                      <Td>{center.processedItems}</Td>
                      <Td>{formatKg(center.recycledQuantity)}</Td>
                      <Td>{formatKg(center.nonRecyclableQuantity)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          ) : <MiniEmpty title="No recycling center data yet" description="Center performance appears once operators record processing results with a recycling center." />}
        </SectionCard>
      </div>
      </>
      )}

      <div className="mt-6">
        <SectionCard title="Quick management" description="Common admin actions.">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { href: "/admin/dashboard/requests", icon: <Icons.clipboard size={18} />, title: "Review requests", desc: "Approve, assign, and track collection work." },
              { href: "/admin/dashboard/categories", icon: <Icons.tag size={18} />, title: "Manage categories", desc: "Update active waste categories and pricing." },
              { href: "/admin/dashboard/operators", icon: <Icons.users size={18} />, title: "Manage operators", desc: "View operator accounts for assignment." },
              { href: "/admin/dashboard/payments", icon: <Icons.wallet size={18} />, title: "Monitor payments", desc: "Review payment records safely." },
            ].map((a) => (
              <Link key={a.href} href={a.href} className="flex items-start gap-3 rounded-xl border border-[var(--border)] p-4 hover:bg-[var(--surface-muted)]">
                <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">{a.icon}</span>
                <div><p className="text-sm font-semibold text-[var(--foreground)]">{a.title}</p><p className="mt-0.5 text-xs leading-5 text-[var(--muted)]">{a.desc}</p></div>
              </Link>
            ))}
          </div>
        </SectionCard>
      </div>
    </AdminShell>
  );
}