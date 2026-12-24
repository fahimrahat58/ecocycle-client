import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms and Conditions | EcoCycle",
  description: "Terms governing the use of the EcoCycle waste collection platform.",
};

export default function TermsPage() {
  return (
    <main className="flex-1 bg-[var(--background)]">
      <section className="border-b border-[var(--border)] bg-[linear-gradient(135deg,#f3f9f6_0%,#ffffff_55%,#eef7f2_100%)]">
        <div className="eco-container py-14 lg:py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Legal</p>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">Terms and Conditions</h1>
          <p className="mt-4 max-w-2xl text-base leading-8 text-[var(--muted)]">
            These terms describe how the EcoCycle application operates. They are a functional summary for this deployment and are not a substitute for review by a qualified legal professional.
          </p>
        </div>
      </section>
      <section className="eco-container py-12">
        <div className="eco-card max-w-3xl space-y-6 p-6 sm:p-8 text-sm leading-7 text-gray-700">
          <div>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Accounts and roles</h2>
            <p className="mt-2">Public registration creates a Customer account. Operators are created by Administrators. Users must not share credentials or attempt to access records belonging to other customers or operators.</p>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Collection requests and cancellations</h2>
            <p className="mt-2">Customers may submit requests for active categories and service areas and may cancel a request only while it is still in a pre-collection status (REQUESTED, APPROVED, or SCHEDULED, including equivalent PENDING/ASSIGNED states). Once collection starts, cancellation must be arranged with the support team.</p>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Fees and payments</h2>
            <p className="mt-2">Final fees are computed on the server from actual collected quantities and the saved category unit prices. Payment is completed through Stripe Checkout; a redirect to the success page alone is not proof of payment. Only server-verified payments mark a request as paid.</p>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Content and availability</h2>
            <p className="mt-2">Uploaded waste images and notes must relate to your own collection request. Service availability, pricing, and processing outcomes depend on the active categories, service areas, and records configured by EcoCycle administrators.</p>
          </div>
          <p className="border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
            See also our <Link href="/privacy" className="text-[var(--primary)] hover:underline">Privacy Policy</Link>.
          </p>
        </div>
      </section>
    </main>
  );
}
