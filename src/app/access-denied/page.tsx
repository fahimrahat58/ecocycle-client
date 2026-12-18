import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Access denied | EcoCycle",
  description: "Your account does not have permission to view this page.",
};

export default function AccessDeniedPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-[#f4f8f5] px-4 py-20">
      <div className="w-full max-w-xl rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-green-700">
          403 — Access denied
        </p>
        <h1 className="mt-4 text-4xl font-bold text-gray-900">
          You don&apos;t have access to this page
        </h1>
        <p className="mt-4 leading-7 text-gray-600">
          Your account does not have permission to view this resource. Return
          home, open your dashboard, or sign in with an account that has access.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white transition hover:bg-green-800"
          >
            Go home
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg border border-green-200 px-5 py-3 font-semibold text-green-700 transition hover:bg-green-50"
          >
            Go to dashboard
          </Link>
          <Link
            href="/login"
            className="rounded-lg border border-gray-300 px-5 py-3 font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            Go to login
          </Link>
        </div>
      </div>
    </main>
  );
}
