import { Suspense } from "react";
import AdminDashboardContent from "./admin-dashboard-content";
import { DashboardFrameSkeleton } from "@/components/ui/skeletons";

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardFrameSkeleton label="Loading admin dashboard" />}>
      <AdminDashboardContent>{children}</AdminDashboardContent>
    </Suspense>
  );
}
