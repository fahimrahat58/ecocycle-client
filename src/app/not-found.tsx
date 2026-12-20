import type { Metadata } from "next";
import Link from "next/link";
import { Icons } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "Page not found | EcoCycle",
  description: "The EcoCycle page you requested could not be found.",
};

export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center bg-[var(--background)] px-4 py-20">
      <div className="eco-card w-full max-w-xl p-10 text-center">
        <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]"><Icons.search size={26} /></span>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">404  -  Page not found</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)]">We couldn&apos;t find that page</h1>
        <p className="mt-4 text-sm leading-7 text-[var(--muted)]">The page may have moved, or the address may be incorrect. Head back home or open your dashboard.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Go to home</Link>
          <Link href="/dashboard" className="rounded-xl border border-[var(--border)] bg-white px-5 py-3 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">Open dashboard</Link>
        </div>
      </div>
    </main>
  );
}
