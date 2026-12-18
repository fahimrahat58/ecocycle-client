"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PRIVATE_PATH_PREFIXES = [
  "/dashboard",
  "/admin",
  "/operator",
  "/login",
  "/register",
  "/payment",
] as const;

const PUBLIC_NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/services", label: "Services" },
  { href: "/waste-categories", label: "Waste categories" },
] as const;

function shouldHidePublicSiteChrome(pathname: string): boolean {
  return PRIVATE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function PublicSiteHeader() {
  const pathname = usePathname();

  if (shouldHidePublicSiteChrome(pathname)) {
    return null;
  }

  const isActive = (href: string) => pathname === href;

  return (
    <header className="border-b border-green-100 bg-white/95">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <Link href="/" className="text-2xl font-bold text-green-700">
          EcoCycle
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
          <nav aria-label="Public site" className="flex flex-wrap gap-2">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive(item.href)
                    ? "bg-green-50 text-green-700"
                    : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/login"
              className="rounded-lg border border-green-200 px-4 py-2 text-sm font-semibold text-green-700 transition hover:bg-green-50"
            >
              Log in
            </Link>
            <Link
              href="/dashboard/requests/new"
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-800"
            >
              Request collection
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
