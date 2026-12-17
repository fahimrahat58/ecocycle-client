import { Suspense } from "react";
import OperatorDashboardContent from "./operator-dashboard-content";

export default function OperatorDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50">
          <p className="text-gray-600" role="status">
            Loading dashboard...
          </p>
        </div>
      }
    >
      <OperatorDashboardContent>{children}</OperatorDashboardContent>
    </Suspense>
  );
}
