"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Icons } from "@/components/ui/icons";

type ErrorPageProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-1 items-center justify-center bg-[var(--background)] px-4 py-20">
      <div role="alert" className="eco-card w-full max-w-xl p-10 text-center">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <Icons.info size={26} />
        </span>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-red-600">
          Something went wrong
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)]">
          This page could not be displayed
        </h1>
        <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
          An unexpected issue interrupted this page. You can try again, or return to a safe page.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-xl border border-[var(--border)] bg-white px-5 py-3 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
