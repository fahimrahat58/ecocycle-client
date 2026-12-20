import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export default async function OperatorDashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  const role = (session.user as { role?: string }).role;
  if (role !== "OPERATOR") redirect(role === "ADMIN" ? "/admin/dashboard" : role === "CUSTOMER" ? "/dashboard" : "/access-denied");
  return <>{children}</>;
}
