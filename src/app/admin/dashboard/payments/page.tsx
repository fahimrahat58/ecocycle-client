"use client";

import AdminShell from "@/components/admin/admin-shell";

export default function AdminPaymentsPage() {
  return (
    <AdminShell title="Payment monitoring" description="Read-only payment visibility for admins.">
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
        <h2 className="text-lg font-semibold">Blocked by missing backend capability</h2>
        <p className="mt-3 text-sm">There is no admin payment list/detail endpoint in the backend. Existing payment endpoints are:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li><code>PATCH /api/admin/collection-requests/:id/final-amount</code> (admin sets final amount; not a payment listing).</li>
          <li><code>POST /api/customer/collection-requests/:id/pay</code> (customer checkout start).</li>
          <li><code>POST /api/webhooks/stripe</code> (Stripe webhook).</li>
        </ul>
        <p className="mt-3 text-sm">The UI cannot display a safe admin payment list without inventing an endpoint or exposing customer-only/Stripe-sensitive data. Payment status remains backend-owned and read-only; no manual “mark as PAID” action is provided.</p>
      </div>
    </AdminShell>
  );
}
