"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useOperatorApi } from "@/hooks/use-operator-api";
import { DashboardFrame } from "@/components/layout/dashboard-frame";
import { listMyNotifications } from "@/lib/notification-api";
import { useEffect, useState } from "react";

interface OperatorShellProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export default function OperatorShell({ title, description, actions, children }: OperatorShellProps) {
  const { call, isOperator } = useOperatorApi();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!isOperator) return;
      try {
        const data = await listMyNotifications(call, { page: 1, limit: 1, unreadOnly: "true" });
        if (active) setUnread(data.unreadCount ?? 0);
      } catch { /* ignore */ }
    }
    void load();
    return () => { active = false; };
  }, [call, isOperator, pathname]);

  return (
    <DashboardFrame
      role="OPERATOR"
      title={title}
      description={description}
      actions={actions}
      navItems={[
        { href: "/operator/dashboard", label: "Overview", icon: "home" },
        { href: "/operator/requests", label: "Assigned Requests", icon: "truck" },
        { href: "/operator/recycling", label: "Recycling", icon: "recycle" },
        { href: "/operator/dashboard/notifications", label: "Notifications", icon: "bell", badge: unread },
        { href: "/operator/dashboard/profile", label: "Profile", icon: "user" },
      ]}
    >
      {children}
    </DashboardFrame>
  );
}
