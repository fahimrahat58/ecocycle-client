"use client";

import { useCallback } from "react";
import DashboardShell from "@/components/customer/dashboard-shell";
import { ErrorState, LoadingState } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getCustomerProfile, type CustomerProfile } from "@/lib/customer-api";
import { formatDate } from "@/lib/request-display";
import { Icons } from "@/components/ui/icons";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{label}</p>
      <p className="mt-2 text-sm font-medium text-[var(--foreground)]">{value || "â€”"}</p>
    </div>
  );
}

export default function CustomerProfilePage() {
  const { call, session, isCustomer } = useCustomerApi();
  const userId = session?.user?.id ?? "anonymous";
  const loadProfile = useCallback(async (): Promise<CustomerProfile> => getCustomerProfile(call), [call]);
  const { state, refetch } = useCustomerResource<CustomerProfile>(`customer-profile:${userId}`, loadProfile, isCustomer);
  const profile = state.status === "success" ? state.data : null;

  return (
    <DashboardShell title="My profile" description="Your account details and contact information.">
      {state.status === "loading" && <LoadingState label="Loading profile..." />}
      {state.status === "error" && <ErrorState message={state.error ?? "Something went wrong."} onRetry={() => void refetch()} />}

      {state.status === "success" && profile && (
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <section className="eco-card p-6">
            <div className="flex items-center gap-4">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-xl font-bold text-[var(--primary)]">
                {(profile.name || profile.email || "U").trim().slice(0, 1).toUpperCase()}
              </span>
              <div>
                <h2 className="text-xl font-semibold text-[var(--foreground)]">{profile.name}</h2>
                <p className="mt-1 text-sm text-[var(--muted)]">{profile.email}</p>
                <span className="mt-2 inline-flex rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)]">{profile.role}</span>
              </div>
            </div>
            <div className="mt-6 rounded-xl border border-[var(--border)] bg-[#f8fbf9] p-4 text-sm leading-6 text-[var(--muted)]">
              <div className="flex gap-3">
                <span className="mt-0.5 text-[var(--primary)]"><Icons.info size={18} /></span>
                <p>Profile details are read-only in this release. Your identity comes from your authenticated account.</p>
              </div>
            </div>
          </section>

          <section className="eco-card p-6">
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Account information</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Details associated with your EcoCycle account.</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="Full name" value={profile.name} />
              <Field label="Email address" value={profile.email} />
              <Field label="Phone number" value={profile.phoneNumber || "Not provided"} />
              <Field label="Account status" value={profile.isActive ? "Active" : "Inactive"} />
              <Field label="Member since" value={formatDate(profile.createdAt)} />
              <Field label="Last updated" value={formatDate(profile.updatedAt)} />
            </div>
          </section>
        </div>
      )}
    </DashboardShell>
  );
}