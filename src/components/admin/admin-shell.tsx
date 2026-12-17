"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

interface AdminShellProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Overview" },
  { href: "/admin/dashboard/categories", label: "Categories" },
  { href: "/admin/dashboard/service-areas", label: "Service Areas" },
  { href: "/admin/dashboard/operators", label: "Operators" },
  { href: "/admin/dashboard/requests", label: "Requests" },
  { href: "/admin/dashboard/payments", label: "Payments" },
  { href: "/admin/dashboard/notifications", label: "Notifications" },
] as const;

export default function AdminShell({
  title,
  description,
  actions,
  children,
}: AdminShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const isAdmin = session?.user?.role === "ADMIN";

  useEffect(() => {
    if (!isPending && !isAdmin) {
      router.replace("/login");
    }
  }, [isAdmin, isPending, router]);

  const handleLogout = async () => {
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  };

  if (isPending || !session || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <p className="text-gray-600" role="status">
          Loading dashboard...
        </p>
      </div>
    );
  }

  const isActive = (href: string) =>
    href === "/admin/dashboard"
      ? pathname === "/admin/dashboard"
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <Link href="/admin/dashboard" className="text-2xl font-bold text-green-700">
            EcoCycle
          </Link>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-5">
            <nav aria-label="Admin dashboard" className="flex flex-wrap gap-2">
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
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="flex items-center gap-4">
              <div className="hidden text-right md:block">
                <p className="font-semibold text-gray-800">
                  {session.user.name || session.user.email}
                </p>
                <p className="text-xs text-gray-500">Admin</p>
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
            <p className="text-sm font-medium text-green-700">ADMIN DASHBOARD</p>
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

