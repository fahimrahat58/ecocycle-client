"use client";

import OperatorShell from "@/components/operator/operator-shell";
import { ProfilePageBody } from "@/components/profile/profile-page";
import { useOperatorApi } from "@/hooks/use-operator-api";

export default function OperatorProfilePage() {
  const { call, session, isOperator } = useOperatorApi();

  return (
    <OperatorShell title="My profile" description="Update your contact details and profile photo.">
      <ProfilePageBody
        role="OPERATOR"
        call={call}
        enabled={isOperator}
        userId={session?.user?.id ?? "anonymous"}
      />
    </OperatorShell>
  );
}
