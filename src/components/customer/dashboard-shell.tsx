"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { listMyNotifications } from "@/lib/notification-api";

interface DashboardShellProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/requests", label: "My requests" },
  { href: "/dashboard/requests/new", label: "New request" },
  { href: "/dashboard/payments", label: "Payments" },
  { href: "/dashboard/recycling-results", label: "Recycling results" },
  { href: "/dashboard/uploads", label: "Documents" },
  { href: "/dashboard/assistant", label: "Assistant" },
  { href: "/dashboard/notifications", label: "Notifications" },
  { href: "/dashboard/profile", label: "Profile" },
] as const;

export default function DashboardShell({
  title,
  description,
  actions,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const { call } = useCustomerApi();
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const isCustomer = session?.user?.role === "CUSTOMER";

  useEffect(() => {
    if (!isPending && !isCustomer) {
      router.replace("/login");
    }
  }, [isCustomer, isPending, router]);

  const refreshUnread = useCallback(async () => {
    if (!isCustomer) return;
    try {
      const data = await listMyNotifications(call, { page: 1, limit: 1, unreadOnly: "true" });
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      // best-effort badge only
    }
  }, [call, isCustomer]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!isCustomer) return;
      try {
        const data = await listMyNotifications(call, { page: 1, limit: 1, unreadOnly: "true" });
        if (active) setUnreadCount(data.unreadCount ?? 0);
      } catch {
        // best-effort badge only
      }
    };

    void load();
    const id = window.setInterval(() => {
      void load();
    }, 60000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [call, isCustomer, pathname, refreshUnread]);

  const handleLogout = async () => {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  };

  if (isPending || !session || !isCustomer) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-600" role="status">
          Loading dashboard...
        </p>
      </div>
    );
  }

  const isActive = (href: string) =>
    href === "/dashboard"
      ? pathname === "/dashboard"
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <Link href="/dashboard" className="text-2xl font-bold text-green-700">
            EcoCycle
          </Link>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <nav aria-label="Customer dashboard" className="flex flex-wrap gap-2">
              {NAV_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive(item.href)
                      ? "bg-green-50 text-green-700"
                      : "text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    {item.label}
                    {item.href === "/dashboard/notifications" && unreadCount > 0 && (
                      <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-green-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </span>
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-4">
              <div className="hidden text-right md:block">
                <p className="font-semibold text-gray-800">
                  {session.user.name || session.user.email}
                </p>
                <p className="text-xs text-gray-500">Customer</p>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-100"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-10">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-green-700">CUSTOMER DASHBOARD</p>
            <h1 className="mt-2 text-3xl font-bold text-gray-900">{title}</h1>
            {description && <p className="mt-2 text-gray-500">{description}</p>}
          </div>

          {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
        </div>

        {children}
      </main>
    </div>
  );
}
