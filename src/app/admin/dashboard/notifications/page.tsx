"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, LoadingState } from "@/components/customer/feedback";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationListData,
} from "@/lib/admin-api";
import { notificationTargetHref } from "@/lib/notification-api";
import { formatDate } from "@/lib/request-display";
import { Icons } from "@/components/ui/icons";

export default function AdminNotificationsPage() {
  const { call, session, isAdmin } = useAdminApi();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const load = useCallback(async (): Promise<NotificationListData> => {
    return listMyNotifications(call, { page, limit: 20, unreadOnly: unreadOnly ? "true" : "false" });
  }, [call, page, unreadOnly]);

  const { state, refetch } = useCustomerResource<NotificationListData>(
    `admin-notifications:${session?.user?.id ?? "anon"}:${page}:${unreadOnly ? "unread" : "all"}`,
    load,
    isAdmin,
  );
  const data = state.status === "success" ? state.data : null;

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
    try { const result = await markAllNotificationsRead(call); await refetch(); setMessage(result.updatedCount > 0 ? `${result.updatedCount} notification(s) marked as read.` : "No unread notifications."); }
    catch (err) { setActionError(getApiMessage(err)); }
    finally { setBusy(null); }
  };

  return (
    <AdminShell title="Notifications" description="System updates related to request review, assignments, and operations." actions={<button type="button" onClick={() => void markAll()} disabled={busy !== null || !data || data.unreadCount === 0} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)] disabled:opacity-50">{busy === "all" ? "Marking..." : "Mark all as read"}</button>}>
      <div className="eco-card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={unreadOnly} onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }} className="h-4 w-4 rounded border-gray-300" />Unread only</label>
          {data && <span className="text-sm text-[var(--muted)]"><span className="font-semibold text-[var(--foreground)]">{data.unreadCount}</span> unread</span>}
        </div>
        {data && <p className="text-sm text-[var(--muted)]">{data.pagination.total} total</p>}
      </div>

      {message && <div role="status" className="mb-4 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{message}</div>}
      {actionError && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{actionError}</div>}

      {state.status === "loading" && <div className="space-y-3"><LoadingState label="Loading notifications..." /><LoadingState label="Loading notifications..." /></div>}
      {state.status === "error" && <ErrorState message={state.error ?? "Unable to load notifications."} onRetry={() => void refetch()} />}
      {state.status === "success" && (!data || data.notifications.length === 0) && <EmptyState title={unreadOnly ? "No unread notifications" : "No notifications yet"} description={unreadOnly ? "You're all caught up." : "Notifications will appear here when relevant events happen."} />}

      {state.status === "success" && data && data.notifications.length > 0 && (
        <>
          <div className="space-y-3">
            {data.notifications.map((n) => {
              const href = notificationTargetHref("ADMIN", n);
              return (
                <article key={n.id} className={`eco-card p-5 ${n.isRead ? "opacity-90" : "ring-1 ring-[rgba(31,122,85,0.18)]"}`}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex gap-3">
                      <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${n.isRead ? "bg-gray-100 text-gray-500" : "bg-[var(--primary-soft)] text-[var(--primary)]"}`}><Icons.bell size={16} /></span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className={`text-sm font-semibold ${n.isRead ? "text-gray-700" : "text-[var(--foreground)]"}`}>{n.title}</h2>
                          {!n.isRead && <span className="inline-flex rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--primary)]">New</span>}
                        </div>
                        <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{n.message}</p>
                        <p className="mt-2 text-xs text-[var(--muted)]">{formatDate(n.createdAt)}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 pl-12 sm:pl-0">
                      {href && <Link href={href} className="text-sm font-semibold text-[var(--primary)] hover:underline">Open</Link>}
                      {!n.isRead && <button type="button" disabled={busy !== null} onClick={() => void markOne(n.id)} className="text-sm font-medium text-[var(--muted)] hover:text-[var(--foreground)] disabled:opacity-50">{busy === n.id ? "..." : "Mark read"}</button>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {data.pagination.totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between gap-4">
              <p className="text-sm text-[var(--muted)]">Page {data.pagination.page} of {data.pagination.totalPages}</p>
              <div className="flex gap-2">
                <button type="button" disabled={!data.pagination.hasPrevious} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-50">Previous</button>
                <button type="button" disabled={!data.pagination.hasNext} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-50">Next</button>
              </div>
            </div>
          )}
        </>
      )}
    </AdminShell>
  );
}