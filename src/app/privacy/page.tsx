import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | EcoCycle",
  description: "How EcoCycle stores and uses account, collection, and payment information.",
};

export default function PrivacyPage() {
  return (
    <main className="flex-1 bg-[var(--background)]">
      <section className="border-b border-[var(--border)] bg-[linear-gradient(135deg,#f3f9f6_0%,#ffffff_55%,#eef7f2_100%)]">
        <div className="eco-container py-14 lg:py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Legal</p>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">Privacy Policy</h1>
          <p className="mt-4 max-w-2xl text-base leading-8 text-[var(--muted)]">
            This page summarizes the data handled by the EcoCycle application. It is a functional disclosure for this deployment and is not a substitute for review by a qualified legal professional.
          </p>
        </div>
      </section>
      <section className="eco-container py-12">
        <div className="eco-card max-w-3xl space-y-6 p-6 sm:p-8 text-sm leading-7 text-gray-700">
          <div>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Account information</h2>
            <p className="mt-2">EcoCycle stores your name, email address, phone number, and authentication credentials (hashed passwords or Google OAuth identifiers) in MongoDB via Better Auth. Your role determines which dashboards and records you can access.</p>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Collection and uploaded content</h2>
            <p className="mt-2">Pickup addresses, waste categories, quantities, collection notes, recycling results, and optional uploaded images are stored to operate the collection workflow. Uploaded images are hosted on Cloudinary when configured.</p>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Payment information</h2>
            <p className="mt-2">Checkout is handled by Stripe. EcoCycle stores payment amounts, currency, statuses, and payment timestamps in MongoDB, together with non-secret public transaction references. Card numbers are never stored by EcoCycle.</p>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Assistant and notifications</h2>
            <p className="mt-2">The optional recycling assistant sends your chat message to the configured Gemini API from the server. In-app notifications are stored in MongoDB for workflow events.</p>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Contact</h2>
            <p className="mt-2">For data questions, contact <a className="text-[var(--primary)] hover:underline" href="mailto:support@ecocycle.local">support@ecocycle.local</a> or <a className="text-[var(--primary)] hover:underline" href="tel:+15550102026">+1 (555) 010-2026</a> (placeholder contact for this deployment).</p>
          </div>
          <p className="border-t border-[var(--border)] pt-4 text-xs text-[var(--muted)]">
            See also our <Link href="/terms" className="text-[var(--primary)] hover:underline">Terms and Conditions</Link>.
          </p>
        </div>
      </section>
    </main>
  );
}
