import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Sign in required | EcoCycle",
  description: "Sign in to access this EcoCycle page.",
};

export default function UnauthorizedPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-[#f4f8f5] px-4 py-20">
      <div className="w-full max-w-xl rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-green-700">
          401 — Sign in required
        </p>
        <h1 className="mt-4 text-4xl font-bold text-gray-900">
          Please sign in to continue
        </h1>
        <p className="mt-4 leading-7 text-gray-600">
          This page requires an authenticated account. Sign in, then return to
          the page you wanted to open.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/login"
            className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white transition hover:bg-green-800"
          >
            Go to login
          </Link>
          <Link
            href="/"
            className="rounded-lg border border-gray-300 px-5 py-3 font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            Go home
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg border border-green-200 px-5 py-3 font-semibold text-green-700 transition hover:bg-green-50"
          >
            Go to dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
