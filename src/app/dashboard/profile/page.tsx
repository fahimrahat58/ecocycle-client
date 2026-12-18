"use client";

import { useCallback } from "react";
import DashboardShell from "@/components/customer/dashboard-shell";
import { ErrorState, LoadingState } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getCustomerProfile, type CustomerProfile } from "@/lib/customer-api";
import { formatDate } from "@/lib/request-display";

export default function CustomerProfilePage() {
  const { call, session, isCustomer } = useCustomerApi();
  const userId = session?.user?.id ?? "anonymous";

  const loadProfile = useCallback(async (): Promise<CustomerProfile> => {
    return getCustomerProfile(call);
  }, [call]);

  const { state, refetch } = useCustomerResource<CustomerProfile>(
    `customer-profile:${userId}`,
    loadProfile,
    isCustomer,
  );

  const profile = state.status === "success" ? state.data ?? null : null;

  return (
    <DashboardShell
      title="My profile"
      description="Account details loaded from your own customer record."
    >
      {state.status === "error" ? (
        <ErrorState
          message={state.error ?? "Unable to load your profile."}
          onRetry={() => void refetch()}
        />
      ) : state.status === "loading" || !profile ? (
        <LoadingState label="Loading profile..." />
      ) : (
        <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <p className="text-sm text-gray-500">Full name</p>
              <p className="mt-1 font-medium text-gray-900">{profile.name}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Email address</p>
              <p className="mt-1 font-medium text-gray-900">{profile.email}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Role</p>
              <p className="mt-1 font-medium text-green-700">{profile.role}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Phone number</p>
              <p className="mt-1 font-medium text-gray-900">
                {profile.phoneNumber || "—"}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Account status</p>
              <p className="mt-1 font-medium text-gray-900">
                {profile.isActive ? "Active" : "Inactive"}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Member since</p>
              <p className="mt-1 font-medium text-gray-900">
                {formatDate(profile.createdAt)}
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Last updated</p>
              <p className="mt-1 font-medium text-gray-900">
                {formatDate(profile.updatedAt)}
              </p>
            </div>
          </div>

          <p className="mt-6 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
            Profile details are read-only in this release. Your identity comes
            from the authenticated session and cannot be changed through a query
            parameter.
          </p>
        </section>
      )}
    </DashboardShell>
  );
}
