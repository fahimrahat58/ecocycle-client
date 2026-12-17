import type { ApiRequestOptions } from "./api";
import type { Pagination } from "./customer-api";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export type NotificationApiCall = <T>(endpoint: string, options?: ApiRequestOptions) => Promise<T>;

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  relatedRequest: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationListData {
  notifications: AppNotification[];
  unreadCount: number;
  pagination: Pagination;
}

const buildQuery = (params: Record<string, string | number | boolean | undefined>) => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const encoded = query.toString();
  return encoded ? `?${encoded}` : "";
};

export const listMyNotifications = async (
  call: NotificationApiCall,
  params: { page: number; limit: number; unreadOnly?: "true" | "false" },
): Promise<NotificationListData> => {
  const response = await call<ApiEnvelope<NotificationListData>>(`/notifications${buildQuery(params)}`);
  return response.data;
};

export const markNotificationRead = async (call: NotificationApiCall, id: string): Promise<AppNotification> => {
  const response = await call<ApiEnvelope<AppNotification>>(`/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" });
  return response.data;
};

export const markAllNotificationsRead = async (call: NotificationApiCall): Promise<{ updatedCount: number }> => {
  const response = await call<ApiEnvelope<{ updatedCount: number }>>("/notifications/read-all", { method: "PATCH" });
  return response.data;
};

export const notificationTargetHref = (role: "CUSTOMER" | "OPERATOR" | "ADMIN", n: AppNotification): string | null => {
  if (!n.relatedRequest) return null;
  if (n.type === "PAYMENT_COMPLETED" && role === "CUSTOMER") {
    return `/dashboard/requests/${encodeURIComponent(n.relatedRequest)}`;
  }
  if (role === "CUSTOMER") return `/dashboard/requests/${encodeURIComponent(n.relatedRequest)}`;
  if (role === "OPERATOR") return `/operator/dashboard/requests/${encodeURIComponent(n.relatedRequest)}`;
  if (role === "ADMIN") return `/admin/dashboard/requests`; // admin request detail is inline; keep safe.
  return null;
};