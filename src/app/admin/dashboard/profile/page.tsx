"use client";

import AdminShell from "@/components/admin/admin-shell";
import { ProfilePageBody } from "@/components/profile/profile-page";
import { useAdminApi } from "@/hooks/use-admin-api";

export default function AdminProfilePage() {
  const { call, session, isAdmin } = useAdminApi();

  return (
    <AdminShell title="My profile" description="Manage your admin name and profile photo.">
      <ProfilePageBody
        role="ADMIN"
        call={call}
        enabled={isAdmin}
        userId={session?.user?.id ?? "anonymous"}
      />
    </AdminShell>
  );
}
