"use client";

import Link from "next/link";
import { useEffect } from "react";
import "./globals.css";

type GlobalErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-screen bg-[#f6faf7] text-[#183126]">
        <main className="flex min-h-screen items-center justify-center px-4 py-12">
          <div
            role="alert"
            className="w-full max-w-xl rounded-2xl border border-[#d9e7df] bg-white p-10 text-center shadow-sm"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#e7f3ec] text-[#1f7a55]">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-7 w-7"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v4m0 4h.01M10.3 4.5l-7.4 12.8A2 2 0 004.6 20h14.8a2 2 0 001.7-2.7l-7.4-12.8a2 2 0 00-3.4 0Z"
                />
              </svg>
            </div>
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-[#1f7a55]">
              EcoCycle
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight">Something went wrong</h1>
            <p className="mt-4 text-sm leading-7 text-[#5f7268]">
              The application hit an unexpected problem. You can try again, or return to the home
              page.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => reset()}
                className="rounded-xl bg-[#1f7a55] px-5 py-3 text-sm font-semibold text-white hover:bg-[#176246]"
              >
                Try again
              </button>
              <Link
                href="/"
                className="rounded-xl border border-[#d9e7df] bg-white px-5 py-3 text-sm font-semibold text-[#183126] hover:bg-[#f2f7f4]"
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
