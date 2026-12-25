import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export default async function DashboardContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const role = session.user.role;

  if (role === "ADMIN") {
    redirect("/admin/dashboard");
  }

  if (role === "OPERATOR") {
    redirect("/operator/dashboard");
  }

  if (role !== "CUSTOMER") {
    redirect("/access-denied");
  }

  return <>{children}</>;
}