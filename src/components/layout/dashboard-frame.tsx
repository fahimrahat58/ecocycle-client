"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MOTION_EASE, PRESS_TRANSITION } from "@/components/motion/app-motion";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-messages";
import { Icons } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useToast } from "@/components/ui/toast";
import { DashboardFrameSkeleton, Skeleton } from "@/components/ui/skeletons";
import { listMyNotifications, markAllNotificationsRead, markNotificationRead, NOTIFICATIONS_CHANGED_EVENT, notificationTargetHref, type AppNotification } from "@/lib/notification-api";
import type { ApiRequestOptions } from "@/lib/api";
import { useRoleGuard } from "@/hooks/use-auth-session";
import { authenticatedApiRequest, clearAuthTokenCache } from "@/lib/auth-runtime";
import { clearCustomerResourceCache } from "@/hooks/use-customer-resource";
import { clearProfileUpdate, useEffectiveProfile } from "@/lib/profile-sync";

export type NavItem = { href: string; label: string; icon: keyof typeof Icons; badge?: number };

type Role = "CUSTOMER" | "OPERATOR" | "ADMIN";

export function DashboardFrame({
  role,
  title,
  description,
  actions,
  navItems,
  children,
}: {
  role: Role;
  title: string;
  description?: string;
  actions?: ReactNode;
  navItems: NavItem[];
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const auth = useRoleGuard(role);
  const { session, status } = auth;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState("");
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const allowed = status === "authenticated" && auth.role === role;
  const profile = useEffectiveProfile(session?.user);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset transient UI on navigation
    setMobileOpen(false); setProfileOpen(false); setNotifOpen(false);
  }, [pathname]);
  useEffect(() => {
    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (profileRef.current && !profileRef.current.contains(t)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(t)) setNotifOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const call = useCallback(
    <T,>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> =>
      authenticatedApiRequest<T>(endpoint, options),
    [],
  );

  const notifRequestRef = useRef(0);
  const notifInFlightRef = useRef(false);

  const refreshNotifications = async (openPanel = false) => {
    if (!allowed) return;
    if (!openPanel && notifInFlightRef.current) return;
    const requestId = notifRequestRef.current + 1;
    notifRequestRef.current = requestId;
    notifInFlightRef.current = true;
    try {
      if (openPanel) setNotifLoading(true);
      setNotifError("");
      const data = await listMyNotifications(call, { page: 1, limit: 6, unreadOnly: "false" });
      if (requestId !== notifRequestRef.current) return;
      setNotifications(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      if (requestId !== notifRequestRef.current) return;
      if (openPanel) setNotifError("We couldn't load notifications. Please try again.");
    } finally {
      if (requestId === notifRequestRef.current) notifInFlightRef.current = false;
      if (openPanel) setNotifLoading(false);
    }
  };

  useEffect(() => {
    if (!allowed) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial async load
    void refreshNotifications();
    const id = window.setInterval(() => { void refreshNotifications(); }, 60000);
    const onFocus = () => { void refreshNotifications(); };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void refreshNotifications();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed, pathname]);

  if (status === "loading" || !allowed || !session) {
    return (
      <DashboardFrameSkeleton
        label={
          status === "loading" && auth.reason === "transient-error"
            ? "Reconnecting to your session"
            : "Loading dashboard"
        }
      />
    );
  }

  const roots: Record<Role, string> = { CUSTOMER: "/dashboard", OPERATOR: "/operator/dashboard", ADMIN: "/admin/dashboard" };
  // Only the most specific matching nav item is active, so nested routes such as
  // /dashboard/requests/new (Request Pickup) do not also highlight /dashboard/requests.
  // Admin short alias routes map onto their /admin/dashboard/* nav targets.
  const normalizeAdminAlias = (path: string): string => {
    const aliases: Array<[string, string]> = [
      ["/admin/areas", "/admin/dashboard/service-areas"],
      ["/admin/requests", "/admin/dashboard/requests"],
      ["/admin/operators", "/admin/dashboard/operators"],
      ["/admin/categories", "/admin/dashboard/categories"],
    ];
    for (const [alias, target] of aliases) {
      if (path === alias || path.startsWith(`${alias}/`)) return `${target}${path.slice(alias.length)}`;
    }
    return path;
  };
  const activePathname =
    role === "CUSTOMER" && pathname === "/dashboard/request-pickup"
      ? "/dashboard/requests/new"
      : role === "ADMIN"
        ? normalizeAdminAlias(pathname)
        : pathname;
  const activeHref = navItems.reduce<string | null>((best, item) => {
    const matches =
      item.href === roots[role]
        ? activePathname === item.href
        : activePathname === item.href || activePathname.startsWith(`${item.href}/`);
    if (!matches) return best;
    return !best || item.href.length > best.length ? item.href : best;
  }, null);
  const isActive = (href: string) => href === activeHref;
  const roleLabel = role === "CUSTOMER" ? "Customer" : role === "OPERATOR" ? "Operator" : "Admin";
  const profileHref =
    role === "CUSTOMER"
      ? "/dashboard/profile"
      : role === "OPERATOR"
        ? "/operator/dashboard/profile"
        : "/admin/dashboard/profile";

  async function handleLogout() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const { error } = await authClient.signOut();
      if (error) throw error;
      clearAuthTokenCache();
      clearCustomerResourceCache();
      clearProfileUpdate();
      setProfileOpen(false);
      setMobileOpen(false);
      setNotifOpen(false);
      toast.success("Signed out successfully", "You have been signed out securely.");
      router.replace("/login");
      router.refresh();
    } catch (caught) {
      toast.error("Sign out failed", getAuthErrorMessage(caught, "signout"));
    } finally {
      setSigningOut(false);
    }
  }

  async function handleMarkRead(id: string) {
    try { await markNotificationRead(call, id); await refreshNotifications(true); } catch { /* ignore */ }
  }
  async function handleMarkAllRead() {
    try { await markAllNotificationsRead(call); await refreshNotifications(true); } catch { /* ignore */ }
  }

  const renderNavLinks = (mobile = false) => (
    <nav aria-label={`${roleLabel} navigation`} className="flex flex-1 flex-col gap-1">
      {navItems.map((item) => {
        const Icon = Icons[item.icon];
        const active = isActive(item.href);
        return (
          <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined}
            onClick={() => mobile && setMobileOpen(false)}
            className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${active ? "bg-[var(--primary-soft)] text-[var(--primary)]" : "text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"}`}>
            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${active ? "bg-white text-[var(--primary)] shadow-sm" : "bg-transparent text-current"}`}><Icon size={18} /></span>
            <span className="flex-1">{item.label}</span>
            {typeof item.badge === "number" && item.badge > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--primary)] px-1.5 py-0.5 text-[10px] font-semibold text-white">{item.badge > 99 ? "99+" : item.badge}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] items-center gap-2.5 border-b border-[var(--border)] px-5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary)] text-white"><Icons.leaf size={18} /></span>
          <div>
            <p className="text-base font-bold tracking-tight text-[var(--foreground)]">EcoCycle</p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">{roleLabel} portal</p>
          </div>
        </Link>
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-4">
        {renderNavLinks(false)}
      </div>
      <div className="border-t border-[var(--border)] p-4">
        <div className="flex items-center gap-3 rounded-xl bg-[var(--surface-muted)] p-3">
          <UserAvatar name={profile.name} image={profile.image} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[var(--foreground)]">{profile.name || "User"}</p>
            <p className="truncate text-xs text-[var(--muted)]">{roleLabel}</p>
          </div>
        </div>
        <button type="button" onClick={handleLogout} disabled={signingOut} className="mt-3 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60">
          <Icons.logout size={17} /> {signingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[280px] border-r border-[var(--border)] bg-white lg:block">{sidebar}</aside>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div key="mobile-nav" className="fixed inset-0 z-50 lg:hidden">
            <motion.button
              type="button"
              aria-label="Close navigation"
              className="absolute inset-0 bg-[#183126]/30"
              onClick={() => setMobileOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: MOTION_EASE }}
            />
            <motion.aside
              className="absolute inset-y-0 left-0 w-[min(86vw,320px)] border-r border-[var(--border)] bg-white shadow-xl"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.24, ease: MOTION_EASE }}
            >
              <button type="button" aria-label="Close menu" onClick={() => setMobileOpen(false)} className="absolute right-3 top-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] text-gray-600 hover:bg-[var(--surface-muted)]"><Icons.close size={18} /></button>
              {sidebar}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="lg:pl-[280px]">
        <header className="sticky top-0 z-20 border-b border-[var(--border)]/80 bg-white/92 backdrop-blur-md">
          <div className="flex min-h-[72px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <motion.button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--surface-muted)] lg:hidden" aria-label="Open menu" onClick={() => setMobileOpen(true)} whileTap={{ scale: 0.95 }} transition={PRESS_TRANSITION}><Icons.menu /></motion.button>
              <div className="hidden sm:block">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">{roleLabel} dashboard</p>
                <p className="text-sm font-medium text-[var(--foreground)]">{profile.name || session.user.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <ThemeToggle />
              <div className="relative" ref={notifRef}>
                <button type="button" aria-label="Open notifications" aria-haspopup="menu" aria-expanded={notifOpen}
                  onClick={() => { const next = !notifOpen; setNotifOpen(next); setProfileOpen(false); if (next) void refreshNotifications(true); }}
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] bg-white text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]">
                  <Icons.bell size={19} />
                  {unreadCount > 0 && <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--primary)] px-1 py-0.5 text-[10px] font-semibold text-white ring-2 ring-white">{unreadCount > 99 ? "99+" : unreadCount}</span>}
                </button>
                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: MOTION_EASE }}
                      className="absolute right-0 mt-2 w-[min(92vw,380px)] origin-top-right rounded-2xl border border-[var(--border)] bg-white shadow-xl"
                    >
                      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
                        <div>
                          <p className="text-sm font-semibold text-[var(--foreground)]">Notifications</p>
                          <p className="text-xs text-[var(--muted)]">{unreadCount} unread</p>
                        </div>
                        {unreadCount > 0 && <button type="button" onClick={() => void handleMarkAllRead()} className="text-xs font-semibold text-[var(--primary)] hover:underline">Mark all read</button>}
                      </div>
                      <div className="max-h-[360px] overflow-y-auto p-2">
                        {notifLoading ? (
                          <div role="status" aria-label="Loading notifications" className="space-y-2 px-1 py-2">
                            {Array.from({ length: 3 }).map((_, index) => (
                              <div key={index} className="rounded-xl px-3 py-3">
                                <Skeleton className="h-4 w-2/3" />
                                <Skeleton className="mt-2 h-3 w-full" />
                                <Skeleton className="mt-2 h-3 w-4/5" />
                                <Skeleton className="mt-3 h-3 w-20" />
                              </div>
                            ))}
                          </div>
                        ) : notifError ? (
                          <div role="alert" className="px-3 py-6 text-center">
                            <p className="text-sm text-red-700">{notifError}</p>
                            <button type="button" onClick={() => void refreshNotifications(true)} className="mt-3 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">Try again</button>
                          </div>
                        ) : notifications.length === 0 ? <p className="px-3 py-6 text-center text-sm text-[var(--muted)]">No notifications yet.</p>
                          : notifications.map((n) => {
                            const href = notificationTargetHref(role, n);
                            const inner = (
                              <div className={`rounded-xl px-3 py-3 ${n.isRead ? "hover:bg-[var(--surface-muted)]" : "bg-[#f3f9f6] hover:bg-[#edf6f1]"}`}>
                                <div className="flex items-start justify-between gap-3">
                                  <p className={`text-sm ${n.isRead ? "font-medium text-gray-800" : "font-semibold text-[var(--foreground)]"}`}>{n.title}</p>
                                  {!n.isRead && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]" />}
                                </div>
                                <p className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--muted)]">{n.message}</p>
                                <div className="mt-2 flex items-center justify-between gap-3">
                                  <span className="text-[11px] text-gray-400">{new Date(n.createdAt).toLocaleDateString()}</span>
                                  {!n.isRead && <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); void handleMarkRead(n.id); }} className="text-[11px] font-semibold text-[var(--primary)] hover:underline">Mark read</button>}
                                </div>
                              </div>
                            );
                            return href ? <Link key={n.id} href={href} onClick={() => setNotifOpen(false)} className="block">{inner}</Link> : <div key={n.id}>{inner}</div>;
                          })}
                      </div>
                      <div className="border-t border-[var(--border)] p-2">
                        <Link href={role === "CUSTOMER" ? "/dashboard/notifications" : role === "OPERATOR" ? "/operator/dashboard/notifications" : "/admin/dashboard/notifications"} onClick={() => setNotifOpen(false)} className="block rounded-lg px-3 py-2 text-center text-sm font-semibold text-[var(--primary)] hover:bg-[var(--surface-muted)]">View all notifications</Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="relative" ref={profileRef}>
                <button type="button" onClick={() => { setProfileOpen((v) => !v); setNotifOpen(false); }} aria-haspopup="menu" aria-expanded={profileOpen}
                  className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-white py-1.5 pl-1.5 pr-2.5 hover:bg-[var(--surface-muted)]">
                  <UserAvatar name={profile.name} image={profile.image} size="sm" />
                  <span className="hidden max-w-[120px] truncate text-sm font-medium text-[var(--foreground)] md:block">{profile.name || "Account"}</span>
                </button>
                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.98 }}
                      transition={{ duration: 0.16, ease: MOTION_EASE }}
                      className="absolute right-0 mt-2 w-56 origin-top-right rounded-xl border border-[var(--border)] bg-white p-1.5 shadow-lg"
                    >
                      <div className="mb-1 border-b border-[var(--border)] px-3 py-2.5">
                        <p className="truncate text-sm font-semibold text-[var(--foreground)]">{profile.name || "User"}</p>
                        <p className="truncate text-xs text-[var(--muted)]">{session.user.email}</p>
                      </div>
                      <Link role="menuitem" href={profileHref} onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-[var(--surface-muted)]"><Icons.user size={16} />Profile</Link>
                      <Link role="menuitem" href="/" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-[var(--surface-muted)]"><Icons.home size={16} />Public website</Link>
                      <button type="button" role="menuitem" onClick={handleLogout} disabled={signingOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"><Icons.logout size={16} />{signingOut ? "Signing out..." : "Logout"}</button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <motion.div
            key={pathname}
            className="mx-auto max-w-7xl"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: MOTION_EASE }}
          >
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">{roleLabel} workspace</p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">{title}</h1>
                {description && <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--muted)]">{description}</p>}
              </div>
              {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
            </div>
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}

