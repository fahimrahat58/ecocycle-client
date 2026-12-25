import { Suspense } from "react";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DashboardFrameSkeleton } from "@/components/ui/skeletons";

async function OperatorLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  const role = (session.user as { role?: string } | undefined)?.role;
  if (role !== "OPERATOR") {
    redirect(
      role === "ADMIN"
        ? "/admin/dashboard"
        : role === "CUSTOMER"
          ? "/dashboard"
          : "/access-denied",
    );
  }
  return <>{children}</>;
}

export default function OperatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardFrameSkeleton label="Loading operator workspace" />}>
      <OperatorLayoutContent>{children}</OperatorLayoutContent>
    </Suspense>
  );
}
