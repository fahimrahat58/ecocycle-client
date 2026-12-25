import { Suspense } from "react";
import OperatorDashboardContent from "./operator-dashboard-content";
import { DashboardFrameSkeleton } from "@/components/ui/skeletons";

export default function OperatorDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardFrameSkeleton label="Loading operator dashboard" />}>
      <OperatorDashboardContent>{children}</OperatorDashboardContent>
    </Suspense>
  );
}
