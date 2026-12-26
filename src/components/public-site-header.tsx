"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MOTION_EASE, PRESS_TRANSITION } from "@/components/motion/app-motion";
import { authClient } from "@/lib/auth-client";
import { clearAuthTokenCache } from "@/lib/auth-runtime";
import { clearProfileUpdate, useEffectiveProfile } from "@/lib/profile-sync";
import { clearCustomerResourceCache } from "@/hooks/use-customer-resource";
import { useAuthSession } from "@/hooks/use-auth-session";
import { getAuthErrorMessage } from "@/lib/auth-messages";
import { Icons } from "@/components/ui/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useToast } from "@/components/ui/toast";

const HIDDEN_PREFIXES = ["/dashboard", "/admin", "/operator", "/payment"] as const;

const NAV_ITEMS = [
  { href: "/", label: "Home", match: ["/"] },
  { href: "/about", label: "About Us", match: ["/about"] },
  { href: "/services", label: "Services", match: ["/services"] },
  { href: "/waste-categories", label: "Categories", match: ["/waste-categories", "/categories"] },
] as const;

function dashboardHref(role?: string | null) {
  if (role === "ADMIN") return "/admin/dashboard";
  if (role === "OPERATOR") return "/operator/dashboard";
  return "/dashboard";
}

function profileHref(role?: string | null) {
  if (role === "ADMIN") return "/admin/dashboard/profile";
  if (role === "OPERATOR") return "/operator/dashboard/profile";
  return "/dashboard/profile";
}

export function PublicSiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const auth = useAuthSession();
  const session = auth.session;
  const isPending = auth.status === "loading";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const profile = useEffectiveProfile(session?.user);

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
  const profileLink = profileHref(role);
  const isActive = (item: (typeof NAV_ITEMS)[number]) =>
    item.match.some((match) => (match === "/" ? pathname === "/" : pathname === match || pathname.startsWith(`${match}/`)));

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
      toast.success("Signed out successfully", "You have been signed out securely.");
      router.push("/");
      router.refresh();
    } catch (caught) {
      toast.error("Sign out failed", getAuthErrorMessage(caught, "signout"));
    } finally {
      setSigningOut(false);
    }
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
              <Link key={item.href} href={item.href} aria-current={isActive(item) ? "page" : undefined}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium ${isActive(item) ? "bg-[var(--primary-soft)] text-[var(--primary)]" : "text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"}`}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <div className="hidden items-center gap-3 lg:flex">
            {!isPending && loggedIn ? (
              <>
                <Link href={dash} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">Dashboard</Link>
                <div className="relative" ref={menuRef}>
                  <button type="button" onClick={() => setProfileOpen((v) => !v)} aria-haspopup="menu" aria-expanded={profileOpen}
                    className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-white py-1.5 pl-1.5 pr-3 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]">
                    <UserAvatar name={profile.name} image={profile.image} size="sm" />
                    <span className="max-w-[140px] truncate">{profile.name || "Account"}</span>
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
                        <div className="border-b border-[var(--border)] px-3 py-2.5 mb-1">
                          <p className="truncate text-sm font-semibold text-[var(--foreground)]">{profile.name || "User"}</p>
                          <p className="truncate text-xs text-[var(--muted)]">{session.user.email}</p>
                        </div>
                        <Link role="menuitem" href={dash} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-[var(--surface-muted)]"><Icons.grid size={16} />Dashboard</Link>
                        <Link role="menuitem" href={profileLink} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-[var(--surface-muted)]"><Icons.user size={16} />Profile</Link>
                        <button type="button" role="menuitem" onClick={handleLogout} disabled={signingOut} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"><Icons.logout size={16} />{signingOut ? "Signing out..." : "Logout"}</button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </>
            ) : !isPending ? (
              <>
                <Link href="/login" className="rounded-lg px-4 py-2 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">Log in</Link>
                <Link href="/register" className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Get started</Link>
              </>
            ) : <div className="h-10 w-24 animate-pulse rounded-lg bg-gray-100" />}
            </div>

            <motion.button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--foreground)] hover:bg-[var(--surface-muted)] lg:hidden"
              aria-label={mobileOpen ? "Close menu" : "Open menu"} aria-expanded={mobileOpen} onClick={() => setMobileOpen((v) => !v)} whileTap={{ scale: 0.95 }} transition={PRESS_TRANSITION}>
              {mobileOpen ? <Icons.close /> : <Icons.menu />}
            </motion.button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {mobileOpen && (
            <motion.div
              key="public-mobile-menu"
              className="overflow-hidden border-t border-[var(--border)] py-4 lg:hidden"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18, ease: MOTION_EASE }}
            >
              <nav aria-label="Mobile" className="flex flex-col gap-1">
                {NAV_ITEMS.map((item) => (
                  <Link key={item.href} href={item.href} aria-current={isActive(item) ? "page" : undefined}
                    className={`rounded-lg px-3 py-2.5 text-sm font-medium ${isActive(item) ? "bg-[var(--primary-soft)] text-[var(--primary)]" : "text-gray-700 hover:bg-[var(--surface-muted)]"}`}>
                    {item.label}
                  </Link>
                ))}
              </nav>
              <div className="mt-4 flex flex-col gap-2 border-t border-[var(--border)] pt-4">
                {!isPending && loggedIn ? (
                  <>
                    <Link href={dash} className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Go to dashboard</Link>
                    <Link href={profileLink} className="rounded-lg border border-[var(--border)] px-4 py-2.5 text-center text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Profile</Link>
                    <button type="button" onClick={handleLogout} disabled={signingOut} className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60">{signingOut ? "Signing out..." : "Logout"}</button>
                  </>
                ) : (
                  <>
                    <Link href="/login" className="rounded-lg border border-[var(--border)] px-4 py-2.5 text-center text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Log in</Link>
                    <Link href="/register" className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Create account</Link>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
