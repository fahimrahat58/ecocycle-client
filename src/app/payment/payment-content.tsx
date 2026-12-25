import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export default async function PaymentContent({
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

  if (session.user.role !== "CUSTOMER") {
    if (session.user.role === "ADMIN") {
      redirect("/admin/dashboard");
    }

    if (session.user.role === "OPERATOR") {
      redirect("/operator/dashboard");
    }

    redirect("/access-denied");
  }

  return <>{children}</>;
}
