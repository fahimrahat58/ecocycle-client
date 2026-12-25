import { Suspense } from "react";
import AdminDashboardContent from "./dashboard/admin-dashboard-content";
import { DashboardFrameSkeleton } from "@/components/ui/skeletons";

// Protects every /admin/* route (including canonical short routes like
// /admin/categories, /admin/requests) with the same server-side role guard.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<DashboardFrameSkeleton label="Loading admin dashboard" />}>
      <AdminDashboardContent>{children}</AdminDashboardContent>
    </Suspense>
  );
}
