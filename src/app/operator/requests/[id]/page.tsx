import { Suspense } from "react";
import OperatorRequestDetails from "../../dashboard/requests/[id]/request-details";
import { RequestDetailSkeleton } from "@/components/ui/skeletons";

export default function OperatorCollectionRequestDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--background)]">
          <div className="eco-container py-10">
            <RequestDetailSkeleton label="Loading request" />
          </div>
        </div>
      }
    >
      {params.then(({ id }) => <OperatorRequestDetails requestId={id} />)}
    </Suspense>
  );
}
