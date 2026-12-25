import { Suspense } from "react";
import DashboardContent from "./dashboard-content";
import { DashboardFrameSkeleton } from "@/components/ui/skeletons";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<DashboardFrameSkeleton label="Loading dashboard" />}>
      <DashboardContent>{children}</DashboardContent>
    </Suspense>
  );
}
