"use client";

import { useCallback, useState } from "react";
import { PaginationBar } from "@/components/ui/pagination-bar";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, StatusBadge } from "@/components/customer/feedback";
import { CardListSkeleton } from "@/components/ui/skeletons";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { useToast } from "@/components/ui/toast";
import { getApiMessage } from "@/lib/api";
import { listMyNotifications, markAllNotificationsRead, markNotificationRead, notificationTargetHref, type NotificationListData } from "@/lib/notification-api";

export default function CustomerNotificationsPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const load = useCallback(async (): Promise<NotificationListData> => {
    return listMyNotifications(call, { page, limit, unreadOnly: unreadOnly ? "true" : "false" });
  }, [call, page, limit, unreadOnly]);

  const { state, refetch } = useCustomerResource<NotificationListData>(
    `customer-notifications:${session?.user?.id ?? "anon"}:${page}:${limit}:${unreadOnly ? "1" : "0"}`, load, isCustomer,
  );
  const data = state.status === "success" ? state.data : null;

  const markOne = async (id: string) => {
    if (busy) return; setBusy(id); setActionError(""); setMessage("");
    try {
      await markNotificationRead(call, id);
      toast.success("Notification marked as read.");
      await refetch();
    }
    catch (err) {
      const msg = getApiMessage(err);
      setActionError(msg);
      toast.error("Could not update notification", msg);
    }
    finally { setBusy(null); }
  };
  const markAll = async () => {
    if (busy) return; setBusy("all"); setActionError(""); setMessage("");
    try {
      const res = await markAllNotificationsRead(call);
      await refetch();
      const msg = res.updatedCount > 0 ? `${res.updatedCount} notification(s) marked as read.` : "No unread notifications.";
      setMessage(msg);
      if (res.updatedCount > 0) toast.success(msg);
      else toast.info(msg);
    }
    catch (err) {
      const msg = getApiMessage(err);
      setActionError(msg);
      toast.error("Could not mark notifications as read", msg);
    }
    finally { setBusy(null); }
  };

  return (
    <DashboardShell title="Notifications" description="Updates about your collection requests and payments.">
      <div className="eco-card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={unreadOnly} onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }} className="h-4 w-4 rounded border-gray-300 text-[var(--primary)] focus:ring-[var(--ring)]" />
            Unread only
          </label>
          {data && <p className="text-sm text-[var(--muted)]"><span className="font-semibold text-[var(--foreground)]">{data.unreadCount}</span> unread</p>}
        </div>
        <button type="button" onClick={() => void markAll()} disabled={busy === "all"} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-60">
          {busy === "all" ? "Updating..." : "Mark all as read"}
        </button>
      </div>

      {message && <p role="status" className="mb-4 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{message}</p>}
      {actionError && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</p>}

      {state.status === "loading" && <CardListSkeleton count={4} variant="notification" label="Loading notifications" />}
      {state.status === "error" && <ErrorState message={state.error ?? "Something went wrong."} onRetry={() => void refetch()} />}
      {state.status === "success" && (!data || data.notifications.length === 0) && (
        <EmptyState title={unreadOnly ? "You're all caught up" : "No notifications yet"} description={unreadOnly ? "You have no unread notifications." : "Notifications will appear here when your requests or payments are updated."} />
      )}

      {state.status === "success" && data && data.notifications.length > 0 && (
        <div className="space-y-3">
          {data.notifications.map((n) => {
            const href = notificationTargetHref("CUSTOMER", n);
            return (
              <article key={n.id} className={`eco-card p-5 ${n.isRead ? "" : "border-[#cfe3d8] bg-[#f6fbf8]"}`}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-[var(--foreground)]">{n.title}</h2>
                      <StatusBadge label={n.isRead ? "Read" : "Unread"} tone={n.isRead ? "bg-gray-100 text-gray-600" : "bg-[#e7f3ec] text-[#1f7a55]"} />
                    </div>
                    <p className="mt-2 text-sm leading-6 text-gray-700">{n.message}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--muted)]">
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                      {href && <Link href={href} className="font-semibold text-[var(--primary)] hover:underline">View related item</Link>}
                    </div>
                  </div>
                  {!n.isRead && (
                    <button type="button" disabled={busy === n.id} onClick={() => void markOne(n.id)} className="shrink-0 rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-60">
                      {busy === n.id ? "Saving..." : "Mark read"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
          {<PaginationBar page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} limit={limit} onPageChange={(p)=>setPage(p)} onLimitChange={(n)=>{setLimit(n); setPage(1);}} itemLabel="notifications" />}
        </div>
      )}
    </DashboardShell>
  );
}