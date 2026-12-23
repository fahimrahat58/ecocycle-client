import { Suspense } from "react";
import OperatorDashboardContent from "./operator-dashboard-content";

export default function OperatorDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div>Loading operator dashboard...</div>}>
      <OperatorDashboardContent>{children}</OperatorDashboardContent>
    </Suspense>
  );
}
