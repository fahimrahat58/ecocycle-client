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

function shouldHidePublicSiteChrome(pathname: string): boolean {
  return PRIVATE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function PublicSiteFooter() {
  const pathname = usePathname();

  if (shouldHidePublicSiteChrome(pathname)) {
    return null;
  }

  return (
    <footer className="border-t border-green-100 bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div className="sm:col-span-2 lg:col-span-2">
          <Link href="/" className="text-xl font-bold text-green-700">
            EcoCycle
          </Link>
          <p className="mt-3 max-w-lg text-sm leading-6 text-gray-600">
            EcoCycle supports recycling collection requests, operator pickup
            records, processing results, fee calculation, and payment where the
            application is configured to accept it.
          </p>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-gray-900">Explore</h2>
          <nav
            aria-label="Public site footer"
            className="mt-3 flex flex-col gap-2 text-sm text-gray-600"
          >
            <Link href="/about" className="hover:text-green-700">
              About
            </Link>
            <Link href="/services" className="hover:text-green-700">
              Services
            </Link>
            <Link href="/waste-categories" className="hover:text-green-700">
              Waste categories
            </Link>
          </nav>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-gray-900">Your account</h2>
          <nav
            aria-label="Account links"
            className="mt-3 flex flex-col gap-2 text-sm text-gray-600"
          >
            <Link href="/login" className="hover:text-green-700">
              Log in
            </Link>
            <Link href="/register" className="hover:text-green-700">
              Register
            </Link>
            <Link
              href="/dashboard/requests/new"
              className="hover:text-green-700"
            >
              New collection request
            </Link>
          </nav>
        </div>
      </div>

      <div className="border-t border-gray-100 px-4 py-5 sm:px-6 lg:px-8">
        <p className="mx-auto max-w-7xl text-xs text-gray-500">
          © EcoCycle. Recycling collection workflows for customers, operators,
          and administrators.
        </p>
      </div>
    </footer>
  );
}
