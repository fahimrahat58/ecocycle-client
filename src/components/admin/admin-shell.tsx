"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useAdminApi } from "@/hooks/use-admin-api";
import { DashboardFrame } from "@/components/layout/dashboard-frame";
import { listMyNotifications } from "@/lib/notification-api";
import { useEffect, useState } from "react";

interface AdminShellProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export default function AdminShell({ title, description, actions, children }: AdminShellProps) {
  const { call, isAdmin } = useAdminApi();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isAdmin) return;
      try {
        const data = await listMyNotifications(call, { page: 1, limit: 1, unreadOnly: "true" });
        if (active) setUnread(data.unreadCount ?? 0);
      } catch { /* ignore */ }
    }
    void load();
    return () => { active = false; };
  }, [call, isAdmin, pathname]);

  return (
    <DashboardFrame
      role="ADMIN"
      title={title}
      description={description}
      actions={actions}
      navItems={[
        { href: "/admin/dashboard", label: "Overview", icon: "chart" },
        { href: "/admin/dashboard/requests", label: "Collection Requests", icon: "list" },
        { href: "/admin/dashboard/categories", label: "Waste Categories", icon: "recycle" },
        { href: "/admin/dashboard/operators", label: "Operators", icon: "truck" },
        { href: "/admin/dashboard/customers", label: "Customers", icon: "user" },
        { href: "/admin/dashboard/service-areas", label: "Service Areas", icon: "mapPin" },
        { href: "/admin/dashboard/recycling-centers", label: "Recycling Centers", icon: "leaf" },
        { href: "/admin/dashboard/payments", label: "Payments", icon: "wallet" },
        { href: "/admin/dashboard/notifications", label: "Notifications", icon: "bell", badge: unread },
        { href: "/admin/dashboard/profile", label: "Profile", icon: "user" },
      ]}
    >
      {children}
    </DashboardFrame>
  );
}
