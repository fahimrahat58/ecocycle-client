"use client";

import DashboardShell from "@/components/customer/dashboard-shell";
import { ProfilePageBody } from "@/components/profile/profile-page";
import { useCustomerApi } from "@/hooks/use-customer-api";

export default function CustomerProfilePage() {
  const { call, session, isCustomer } = useCustomerApi();

  return (
    <DashboardShell title="My profile" description="Update your contact details and profile image.">
      <ProfilePageBody
        role="CUSTOMER"
        call={call}
        enabled={isCustomer}
        userId={session?.user?.id ?? "anonymous"}
      />
    </DashboardShell>
  );
}
