export default function Loading() {
  return (
    <main
      role="status"
      className="flex flex-1 items-center justify-center bg-[#f4f8f5] px-4 py-20"
    >
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-green-100 border-t-green-700" />
        <p className="mt-5 text-lg font-semibold text-gray-900">
          Loading EcoCycle
        </p>
        <p className="mt-2 text-sm text-gray-500">Preparing the page...</p>
        <div className="mt-6 space-y-3" aria-hidden="true">
          <div className="h-3 w-full animate-pulse rounded bg-gray-100" />
          <div className="h-3 w-5/6 animate-pulse rounded bg-gray-100" />
          <div className="h-3 w-2/3 animate-pulse rounded bg-gray-100" />
        </div>
      </div>
    </main>
  );
}
