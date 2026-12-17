import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export default async function OperatorDashboardContent({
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

  if (session.user.role !== "OPERATOR") {
    if (session.user.role === "ADMIN") {
      redirect("/admin/dashboard");
    }

    redirect("/dashboard");
  }

  return <>{children}</>;
}
