"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notificationTargetHref,
  type NotificationListData,
} from "@/lib/notification-api";

export default function CustomerNotificationsPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const load = useCallback(async (): Promise<NotificationListData> => {
    return listMyNotifications(call, { page, limit: 20, unreadOnly: unreadOnly ? "true" : "false" });
  }, [call, page, unreadOnly]);

  const { state, refetch } = useCustomerResource<NotificationListData>(
    `customer-notifications:${session?.user?.id ?? "anon"}:${page}:${unreadOnly ? "1" : "0"}`,
    load,
    isCustomer,
  );
  const data = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const markOne = async (id: string) => {
    if (busy) return;
    setBusy(id); setActionError(""); setMessage("");
    try { await markNotificationRead(call, id); await refetch(); }
    catch (err) { setActionError(getApiMessage(err)); }
    finally { setBusy(null); }
  };

  const markAll = async () => {
    if (busy) return;
    setBusy("all"); setActionError(""); setMessage("");
    try {
      const res = await markAllNotificationsRead(call);
      await refetch();
      setMessage(res.updatedCount > 0 ? `${res.updatedCount} notification(s) marked as read.` : "No unread notifications.");
    } catch (err) { setActionError(getApiMessage(err)); }
    finally { setBusy(null); }
  };

  return (
    <DashboardShell title="Notifications" description="Updates about your collection requests and payments.">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={unreadOnly} onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }} className="h-4 w-4 rounded border-gray-300" />
            Unread only
          </label>
          {data && <p className="text-sm text-gray-500">Unread: {data.unreadCount}</p>}
        </div>
        <button type="button" onClick={() => void markAll()} disabled={busy === "all"} className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60">
          {busy === "all" ? "Updating..." : "Mark all as read"}
        </button>
      </div>

      {message && <p className="mb-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>}
      {actionError && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{actionError}</p>}

      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : loading ? (
        <div role="status" className="space-y-4"><LoadingState label="Loading notifications..." /><LoadingState label="Loading notifications..." /></div>
      ) : !data || data.notifications.length === 0 ? (
        <EmptyState title="No notifications" description={unreadOnly ? "You have no unread notifications." : "Notifications will appear here when your requests are updated."} />
      ) : (
        <div className="space-y-3">
          {data.notifications.map((n) => {
            const href = notificationTargetHref("CUSTOMER", n);
            return (
              <article key={n.id} className={`rounded-2xl border p-5 shadow-sm ${n.isRead ? "border-gray-200 bg-white" : "border-green-200 bg-green-50/40"}`}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold text-gray-900">{n.title}</h2>
                      <StatusBadge label={n.isRead ? "Read" : "Unread"} tone={n.isRead ? "bg-gray-100 text-gray-600" : "bg-green-100 text-green-700"} />
                    </div>
                    <p className="mt-2 text-sm text-gray-700">{n.message}</p>
                    <p className="mt-2 text-xs text-gray-500">{new Date(n.createdAt).toLocaleString()}</p>
                    {href && <Link href={href} className="mt-2 inline-block text-sm font-medium text-green-700 hover:underline">View related request</Link>}
                  </div>
                  {!n.isRead && (
                    <button type="button" disabled={busy === n.id} onClick={() => void markOne(n.id)} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60">
                      {busy === n.id ? "Saving..." : "Mark read"}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
          <div className="flex items-center justify-between pt-2 text-sm text-gray-600">
            <p>Page {data.pagination.page} of {data.pagination.totalPages}</p>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 disabled:opacity-50">Previous</button>
              <button type="button" disabled={!data.pagination.hasNext} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 disabled:opacity-50">Next</button>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
