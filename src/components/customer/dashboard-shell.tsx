"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { DashboardFrame } from "@/components/layout/dashboard-frame";
import { listMyNotifications } from "@/lib/notification-api";
import { useEffect, useState } from "react";

interface DashboardShellProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export default function DashboardShell({ title, description, actions, children }: DashboardShellProps) {
  const { call, isCustomer } = useCustomerApi();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isCustomer) return;
      try {
        const data = await listMyNotifications(call, { page: 1, limit: 1, unreadOnly: "true" });
        if (active) setUnread(data.unreadCount ?? 0);
      } catch { /* ignore */ }
    }
    void load();
    return () => { active = false; };
  }, [call, isCustomer, pathname]);

  return (
    <DashboardFrame
      role="CUSTOMER"
      title={title}
      description={description}
      actions={actions}
      navItems={[
        { href: "/dashboard", label: "Overview", icon: "home" },
        { href: "/dashboard/requests/new", label: "Request Pickup", icon: "plus" },
        { href: "/dashboard/requests", label: "My Requests", icon: "list" },
        { href: "/dashboard/payments", label: "Payments", icon: "wallet" },
        { href: "/dashboard/profile", label: "Profile", icon: "user" },
        { href: "/dashboard/notifications", label: "Notifications", icon: "bell", badge: unread },
        { href: "/dashboard/recycling-results", label: "Recycling Results", icon: "recycle" },
        { href: "/dashboard/assistant", label: "AI Assistant", icon: "message" },
        { href: "/dashboard/uploads", label: "Documents", icon: "file" },
      ]}
    >
      {children}
    </DashboardFrame>
  );
}
