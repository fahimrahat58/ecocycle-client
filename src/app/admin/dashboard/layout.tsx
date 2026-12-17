import { Suspense } from "react";
import AdminDashboardContent from "./admin-dashboard-content";

export default function AdminDashboardLayout({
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
      <AdminDashboardContent>{children}</AdminDashboardContent>
    </Suspense>
  );
}
