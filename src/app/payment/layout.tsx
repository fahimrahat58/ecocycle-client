import { Suspense } from "react";
import PaymentContent from "./payment-content";
import { DashboardFrameSkeleton } from "@/components/ui/skeletons";

export default function PaymentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardFrameSkeleton label="Loading payment status" />}>
      <PaymentContent>{children}</PaymentContent>
    </Suspense>
  );
}
