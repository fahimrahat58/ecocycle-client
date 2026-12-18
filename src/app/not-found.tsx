import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found | EcoCycle",
  description: "The EcoCycle page you requested could not be found.",
};

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center bg-[#f4f8f5] px-4 py-20">
      <div className="w-full max-w-xl rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm sm:p-10">
        <p className="text-sm font-semibold uppercase tracking-wide text-green-700">
          404 — Page not found
        </p>
        <h1 className="mt-4 text-4xl font-bold text-gray-900">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-4 leading-7 text-gray-600">
          The page may have moved, or the address may be incorrect. Return to
          the EcoCycle home page to continue.
        </p>
        <Link
          href="/"
          className="mt-7 inline-flex rounded-lg bg-green-700 px-5 py-3 font-semibold text-white transition hover:bg-green-800"
        >
          Go to home page
        </Link>
      </div>
    </main>
  );
}
