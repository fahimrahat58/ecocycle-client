"use client";

import Link from "next/link";
import { useEffect } from "react";
import "./globals.css";

export default function GlobalError({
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
    <html lang="en" className="h-full antialiased">
      <body className="min-h-screen bg-[#f4f8f5] text-gray-900">
        <main className="flex min-h-screen items-center justify-center px-4 py-12">
          <div
            role="alert"
            className="w-full max-w-xl rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm sm:p-10"
          >
            <p className="text-sm font-semibold uppercase tracking-wide text-green-700">
              EcoCycle
            </p>
            <h1 className="mt-4 text-3xl font-bold text-gray-900">
              Something went wrong
            </h1>
            <p className="mt-4 leading-7 text-gray-600">
              The application hit an unexpected problem. Try again, or return
              to the home page. Details are not shown here.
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
      </body>
    </html>
  );
}
