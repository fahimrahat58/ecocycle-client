"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Icons } from "@/components/ui/icons";

const HIDDEN_PREFIXES = ["/dashboard", "/admin", "/operator", "/payment"] as const;

const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/services", label: "Services" },
  { href: "/waste-categories", label: "Categories" },
] as const;

function dashboardHref(role?: string | null) {
  if (role === "ADMIN") return "/admin/dashboard";
  if (role === "OPERATOR") return "/operator/dashboard";
  return "/dashboard";
}

export function PublicSiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const hide = HIDDEN_PREFIXES.some((p) => pathname.startsWith(p));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset menus on navigation
    setMobileOpen(false); setProfileOpen(false);
  }, [pathname]);
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setProfileOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  if (hide) return null;

  const role = (session?.user as { role?: string } | undefined)?.role;
  const loggedIn = !!session?.user;
  const dash = dashboardHref(role);
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  const initials = (session?.user?.name || session?.user?.email || "U").trim().slice(0, 1).toUpperCase();

  async function handleLogout() {
    await authClient.signOut();
    setProfileOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)]/80 bg-white/92 backdrop-blur-md">
      <div className="eco-container">
        <div className="flex min-h-[72px] items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 text-[var(--foreground)]">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary)] text-white shadow-sm">
              <Icons.leaf size={20} />
            </span>
            <span className="text-xl font-bold tracking-tight">Eco<span className="text-[var(--primary)]">Cycle</span></span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.map((item) => (
              <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium ${isActive(item.href) ? "bg-[var(--primary-soft)] text-[var(--primary)]" : "text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"}`}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            {!isPending && loggedIn ? (
              <>
                <Link href={dash} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">Dashboard</Link>
                <div className="relative" ref={menuRef}>
                  <button type="button" onClick={() => setProfileOpen((v) => !v)} aria-haspopup="menu" aria-expanded={profileOpen}
                    className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-white py-1.5 pl-1.5 pr-3 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--primary-soft)] text-xs font-bold text-[var(--primary)]">{initials}</span>
                    <span className="max-w-[140px] truncate">{session.user.name || "Account"}</span>
                  </button>
                  {profileOpen && (
                    <div role="menu" className="absolute right-0 mt-2 w-56 rounded-xl border border-[var(--border)] bg-white p-1.5 shadow-lg">
                      <div className="border-b border-[var(--border)] px-3 py-2.5 mb-1">
                        <p className="truncate text-sm font-semibold text-[var(--foreground)]">{session.user.name || "User"}</p>
                        <p className="truncate text-xs text-[var(--muted)]">{session.user.email}</p>
                      </div>
                      <Link role="menuitem" href={dash} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-[var(--surface-muted)]"><Icons.grid size={16} />Dashboard</Link>
                      {role === "CUSTOMER" && <Link role="menuitem" href="/dashboard/profile" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-[var(--surface-muted)]"><Icons.user size={16} />Profile</Link>}
                      <button type="button" role="menuitem" onClick={handleLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-700 hover:bg-red-50"><Icons.logout size={16} />Logout</button>
                    </div>
                  )}
                </div>
              </>
            ) : !isPending ? (
              <>
                <Link href="/login" className="rounded-lg px-4 py-2 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">Log in</Link>
                <Link href="/register" className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Get started</Link>
              </>
            ) : <div className="h-10 w-24 animate-pulse rounded-lg bg-gray-100" />}
          </div>

          <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--surface-muted)] lg:hidden"
            aria-label={mobileOpen ? "Close menu" : "Open menu"} aria-expanded={mobileOpen} onClick={() => setMobileOpen((v) => !v)}>
            {mobileOpen ? <Icons.close /> : <Icons.menu />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-[var(--border)] py-4 lg:hidden">
            <nav aria-label="Mobile" className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => (
                <Link key={item.href} href={item.href} aria-current={isActive(item.href) ? "page" : undefined}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium ${isActive(item.href) ? "bg-[var(--primary-soft)] text-[var(--primary)]" : "text-gray-700 hover:bg-[var(--surface-muted)]"}`}>
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-4 flex flex-col gap-2 border-t border-[var(--border)] pt-4">
              {!isPending && loggedIn ? (
                <>
                  <Link href={dash} className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Go to dashboard</Link>
                  {role === "CUSTOMER" && <Link href="/dashboard/profile" className="rounded-lg border border-[var(--border)] px-4 py-2.5 text-center text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Profile</Link>}
                  <button type="button" onClick={handleLogout} className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100">Logout</button>
                </>
              ) : (
                <>
                  <Link href="/login" className="rounded-lg border border-[var(--border)] px-4 py-2.5 text-center text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Log in</Link>
                  <Link href="/register" className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Create account</Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
