"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/admin-shell";
import { ErrorState, LoadingState } from "@/components/customer/feedback";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getAdminAnalytics, type AdminAnalytics } from "@/lib/admin-api";
import { formatAmount, formatCollectionStatus } from "@/lib/request-display";
import { StatCard, SectionCard, MiniEmpty, TableWrap, Th, Td, PrimaryLink } from "@/components/ui/primitives";
import { Icons } from "@/components/ui/icons";
import { SimpleBarChart, SimpleDonutChart, ChartLegend, CHART_COLORS } from "@/components/charts/simple-charts";

export default function AdminDashboardPage() {
  const { call, session, isAdmin } = useAdminApi();
  const userId = session?.user?.id ?? "anonymous";
  const loadAnalytics = useCallback(async (): Promise<AdminAnalytics> => getAdminAnalytics(call), [call]);
  const { state, refetch } = useCustomerResource<AdminAnalytics>(`admin-analytics:${userId}`, loadAnalytics, isAdmin);
  const analytics = state.status === "success" ? state.data : null;
  const firstName = session?.user?.name?.trim().split(/\s+/)[0] || "Admin";

  const statusData = useMemo(() => (analytics?.statusBreakdown ?? []).filter((s) => s.count > 0).map((s) => ({ name: formatCollectionStatus(s.status), value: s.count })), [analytics]);
  const monthlyData = useMemo(() => (analytics?.monthlyRequests ?? []).map((m) => ({ month: m.month, requests: m.count })), [analytics]);
  const categoryData = useMemo(() => (analytics?.categoryBreakdown ?? []).slice(0, 6).map((c) => ({ name: c.categoryName, count: c.requestCount })), [analytics]);
  const paymentLabel = (status: string) => status === 'SUCCEEDED' ? 'Succeeded' : status === 'PENDING' ? 'Pending' : status === 'FAILED' ? 'Failed' : status === 'CANCELLED' ? 'Cancelled' : status;
  const paymentData = useMemo(() => (analytics?.paymentBreakdown ?? []).filter((p) => p.count > 0).map((p) => ({ name: paymentLabel(p.status), value: p.count, amount: p.amount })), [analytics]);

  return (
    <AdminShell title={`Welcome, ${firstName}`} description="Monitor operations, request flow, and platform activity across EcoCycle." actions={<PrimaryLink href="/admin/dashboard/requests">Manage requests</PrimaryLink>}>
      {state.status === "loading" && <div className="mb-6"><LoadingState label="Loading dashboard analytics..." /></div>}
      {state.status === "error" && <div className="mb-6"><ErrorState message={state.error ?? "Unable to load analytics."} onRetry={() => void refetch()} /></div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total requests" value={analytics?.summary.totalRequests ?? "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â"} icon={<Icons.list size={20} />} tone="green" />
        <StatCard label="Completed" value={analytics?.summary.completedRequests ?? "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â"} icon={<Icons.checkCircle size={20} />} tone="blue" />
        <StatCard label="Total revenue" value={analytics ? formatAmount(analytics.summary.totalRevenue) : "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â"} icon={<Icons.wallet size={20} />} tone="slate" detail={analytics ? `${analytics.summary.paidRequests} paid requests` : undefined} />
        <StatCard label="Active categories" value={analytics?.summary.activeCategories ?? "ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â"} icon={<Icons.tag size={20} />} tone="amber" detail={analytics ? `${analytics.summary.totalOperators} operators` : undefined} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SectionCard title="Request status breakdown" description="Current distribution of collection requests by status.">
          {statusData.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
              <SimpleDonutChart data={statusData} nameKey="name" valueKey="value" />
              <ChartLegend items={statusData.map((d, i) => ({ label: `${d.name} (${d.value})`, color: CHART_COLORS[i % CHART_COLORS.length] }))} />
            </div>
          ) : <MiniEmpty title="No status data yet" description="Request status distribution will appear here once requests exist." />}
        </SectionCard>

        <SectionCard title="Monthly requests" description="Request volume over recent months.">
          {monthlyData.length > 0 ? <SimpleBarChart data={monthlyData} xKey="month" yKey="requests" color="#1f7a55" /> : <MiniEmpty title="No monthly data yet" description="Monthly request trends will appear here." />}
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SectionCard title="Top categories" description="Most requested waste categories.">
          {categoryData.length > 0 ? <SimpleBarChart data={categoryData} xKey="name" yKey="count" color="#2f6f95" /> : <MiniEmpty title="No category data yet" description="Category breakdown will appear when requests include categories." />}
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

      <div className="mt-6">
        <SectionCard title="Quick management" description="Common admin actions.">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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