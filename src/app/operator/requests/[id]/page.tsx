import { Suspense } from "react";
import OperatorRequestDetails from "../../dashboard/requests/[id]/request-details";

export default function OperatorCollectionRequestDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50">
          <p className="text-gray-600" role="status">
            Loading request...
          </p>
        </div>
      }
    >
      {params.then(({ id }) => <OperatorRequestDetails requestId={id} />)}
    </Suspense>
  );
}
