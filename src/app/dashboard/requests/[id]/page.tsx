import { Suspense } from "react";
import RequestDetails from "./request-details";
import { RequestDetailSkeleton } from "@/components/ui/skeletons";

export default function CollectionRequestDetailsPage({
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
      {params.then(({ id }) => <RequestDetails requestId={id} />)}
    </Suspense>
  );
}
