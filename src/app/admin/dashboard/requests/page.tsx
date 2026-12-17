"use client";

import AdminShell from "@/components/admin/admin-shell";

export default function AdminRequestsPage() {
  return (
    <AdminShell title="Collection requests" description="Admin request management.">
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-900">
        <h2 className="text-lg font-semibold">Blocked by missing backend capability</h2>
        <p className="mt-3 text-sm">The backend does not expose an admin collection-request list or detail endpoint. Existing request endpoints are customer-scoped (<code>GET /api/customer/collection-requests</code>, <code>GET /api/customer/collection-requests/:id</code>) and operator-scoped (<code>GET /api/operator/collection-requests</code>, <code>GET /api/operator/collection-requests/:id</code>).</p>
        <p className="mt-3 text-sm">Because of this, the admin UI cannot safely:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>List/search/filter all collection requests.</li>
          <li>View request details with customer/category/address data for admin.</li>
          <li>Select a request to assign/reassign an operator.</li>
          <li>Set final amount from a request context (endpoint exists but no admin request lookup/detail flow exists).</li>
          <li>Compute request/payment overview counts from real admin-visible data.</li>
        </ul>
        <p className="mt-3 text-sm">No fake endpoint, mock data, or customer-scoped data access was used.</p>
      </div>
    </AdminShell>
  );
}
