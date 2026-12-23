import { Suspense } from "react";
import AdminDashboardContent from "./admin-dashboard-content";

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div>Loading admin dashboard...</div>}>
      <AdminDashboardContent>{children}</AdminDashboardContent>
    </Suspense>
  );
}
