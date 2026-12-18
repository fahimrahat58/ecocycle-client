"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 items-center justify-center bg-[#f4f8f5] px-4 py-20">
      <div
        role="alert"
        className="w-full max-w-xl rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm sm:p-10"
      >
        <p className="text-sm font-semibold uppercase tracking-wide text-red-600">
          Something went wrong
        </p>
        <h1 className="mt-4 text-3xl font-bold text-gray-900">
          This page could not be displayed
        </h1>
        <p className="mt-4 leading-7 text-gray-600">
          An unexpected issue interrupted this page. Try again, or return to the
          EcoCycle home page. Details are not shown here.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => retry()}
            className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white transition hover:bg-green-800"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-lg border border-gray-300 px-5 py-3 font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
