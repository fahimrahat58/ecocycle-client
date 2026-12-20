"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { StatusBadge, LoadingState, ErrorState } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getCustomerAnalytics, listCustomerRequests, type CollectionRequest } from "@/lib/customer-api";
import { collectionStatusTone, formatAmount, formatCollectionStatus, formatDate, formatPaymentStatus, paymentStatusTone } from "@/lib/request-display";
import { StatCard, SectionCard, MiniEmpty, TableWrap, Th, Td, PrimaryLink } from "@/components/ui/primitives";
import { Icons } from "@/components/ui/icons";
import { SimpleDonutChart, ChartLegend, CHART_COLORS, SimpleBarChart } from "@/components/charts/simple-charts";

export default function CustomerDashboardPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const loadAnalytics = useCallback(async () => getCustomerAnalytics(call), [call]);
  const loadRecent = useCallback(async () => listCustomerRequests(call, { page: 1, limit: 5 }), [call]);

  const analytics = useCustomerResource(`customer-analytics:${session?.user?.id ?? "anon"}`, loadAnalytics, isCustomer);
  const recent = useCustomerResource(`customer-recent:${session?.user?.id ?? "anon"}`, loadRecent, isCustomer);

  const summary = analytics.state.status === "success" ? analytics.state.data?.summary : null;
  const requests = recent.state.status === "success" ? (recent.state.data?.collectionRequests ?? []) : [];

  const statusChartData = useMemo(() => {
    const statusBreakdown = analytics.state.status === "success" ? (analytics.state.data?.statusBreakdown ?? []) : [];
    return statusBreakdown
      .filter((s) => s.count > 0)
      .map((s) => ({ name: formatCollectionStatus(s.status), value: s.count }));
  }, [analytics.state]);

  const monthlyChartData = useMemo(() => {
    const monthly = analytics.state.status === "success" ? (analytics.state.data?.monthlyRequests ?? []) : [];
    return monthly.map((m) => ({ month: m.month, requests: m.count }));
  }, [analytics.state]);
  const firstName = session?.user?.name?.trim().split(/\s+/)[0] || "there";

  return (
    <DashboardShell
      title={`Welcome back, ${firstName}`}
      description="Track your pickup requests, payments, and recycling impact from one place."
      actions={<PrimaryLink href="/dashboard/requests/new">Request pickup</PrimaryLink>}
    >
      {analytics.state.status === "loading" && <div className="mb-6"><LoadingState label="Loading your dashboard..." /></div>}
      {analytics.state.status === "error" && <div className="mb-6"><ErrorState message={analytics.state.error ?? "Unable to load analytics."} onRetry={() => void analytics.refetch()} /></div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total requests" value={summary?.totalRequests ?? "â€”"} icon={<Icons.list size={20} />} tone="green" />
        <StatCard label="Pending" value={summary?.pendingRequests ?? "â€”"} icon={<Icons.clock size={20} />} tone="amber" />
        <StatCard label="Completed" value={summary?.completedRequests ?? "â€”"} icon={<Icons.checkCircle size={20} />} tone="blue" />
        <StatCard label="Total paid" value={summary ? formatAmount(summary.totalPaid) : "â€”"} icon={<Icons.wallet size={20} />} tone="slate" detail={summary ? `${formatAmount(summary.totalRecycled)} recycled` : undefined} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SectionCard title="Request status overview" description="A snapshot of where your requests stand.">
          {statusChartData.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-center">
              <SimpleDonutChart data={statusChartData} nameKey="name" valueKey="value" />
              <ChartLegend items={statusChartData.map((d, i) => ({ label: `${d.name} (${d.value})`, color: CHART_COLORS[i % CHART_COLORS.length] }))} />
            </div>
          ) : (
            <MiniEmpty title="No request data yet" description="Once you submit pickup requests, your status breakdown will appear here." />
          )}
        </SectionCard>

        <SectionCard title="Monthly requests" description="How many requests you created over recent months.">
          {monthlyChartData.length > 0 ? (
            <SimpleBarChart data={monthlyChartData} xKey="month" yKey="requests" />
          ) : (
            <MiniEmpty title="No monthly data yet" description="Your request activity will appear here over time." />
          )}
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <SectionCard title="Recent requests" description="Your latest pickup requests and their current status." action={<Link href="/dashboard/requests" className="text-sm font-semibold text-[var(--primary)] hover:underline">View all</Link>}>
          {recent.state.status === "loading" && <LoadingState label="Loading recent requests..." />}
          {recent.state.status === "error" && <ErrorState message={recent.state.error ?? "Unable to load requests."} onRetry={() => void recent.refetch()} />}
          {recent.state.status === "success" && requests.length === 0 && (
            <MiniEmpty title="No requests yet" description="When you request a pickup, it will show up here." />
          )}
          {recent.state.status === "success" && requests.length > 0 && (
            <TableWrap>
              <table className="min-w-full divide-y divide-[var(--border)]">
                <thead className="bg-[var(--surface-muted)]">
                  <tr><Th>Request</Th><Th>Service area</Th><Th>Status</Th><Th>Payment</Th><Th>Date</Th><Th className="text-right">Action</Th></tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] bg-white">
                  {requests.map((r: CollectionRequest) => (
                    <tr key={r.id} className="hover:bg-[#fafdfb]">
                      <Td><p className="font-medium text-[var(--foreground)]">{r.wasteCategory?.name ?? (r.items?.[0]?.wasteCategory?.name ? `${r.items[0].wasteCategory.name}${(r.items?.length ?? 0) > 1 ? ` +${(r.items?.length ?? 1) - 1}` : ""}` : "Collection request")}</p><p className="mt-0.5 text-xs text-[var(--muted)]">{r.id.slice(-8).toUpperCase()}</p></Td>
                      <Td>{r.serviceArea?.name ?? "â€”"}</Td>
                      <Td><StatusBadge label={formatCollectionStatus(r.collectionStatus)} tone={collectionStatusTone(r.collectionStatus)} /></Td>
                      <Td><StatusBadge label={formatPaymentStatus(r.paymentStatus)} tone={paymentStatusTone(r.paymentStatus)} /></Td>
                      <Td className="whitespace-nowrap">{formatDate(r.createdAt)}</Td>
                      <Td className="text-right"><Link href={`/dashboard/requests/${r.id}`} className="text-sm font-semibold text-[var(--primary)] hover:underline">View</Link></Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
        </SectionCard>

        <SectionCard title="Quick actions" description="Common things you can do right now.">
          <div className="grid gap-3">
            {[
              { href: "/dashboard/requests/new", icon: <Icons.plus size={18} />, title: "Create a new request", desc: "Schedule a waste pickup in a few steps." },
              { href: "/dashboard/requests", icon: <Icons.list size={18} />, title: "View my requests", desc: "Track status, details, and payments." },
              { href: "/dashboard/recycling-results", icon: <Icons.recycle size={18} />, title: "Recycling results", desc: "See how your collected waste was processed." },
              { href: "/dashboard/assistant", icon: <Icons.message size={18} />, title: "Ask EcoCycle Assistant", desc: "Get help with recycling and the platform." },
            ].map((a) => (
              <Link key={a.href} href={a.href} className="flex items-start gap-3 rounded-xl border border-[var(--border)] p-4 hover:bg-[var(--surface-muted)]">
                <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">{a.icon}</span>
                <div>
                  <p className="text-sm font-semibold text-[var(--foreground)]">{a.title}</p>
                  <p className="mt-0.5 text-xs leading-5 text-[var(--muted)]">{a.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </SectionCard>
      </div>
    </DashboardShell>
  );
}