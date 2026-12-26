"use client";

import { useCallback, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import DashboardShell from "@/components/customer/dashboard-shell";
import { EmptyState, ErrorState, FieldError } from "@/components/customer/feedback";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { CardListSkeleton, Skeleton, SkeletonStatus } from "@/components/ui/skeletons";
import { useToast } from "@/components/ui/toast";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import { syncAfterCustomerRequestMutation } from "@/lib/resource-sync";
import {
  listCustomerRequests,
  type CollectionRequestListData,
} from "@/lib/customer-api";
import { formatDate } from "@/lib/request-display";
import {
  deleteUpload,
  listUploads,
  UPLOAD_ACCEPTED_TYPES,
  UPLOAD_MAX_BYTES,
  uploadFile,
  type UploadListData,
} from "@/lib/upload-api";

const readFileAsBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read this file."));
        return;
      }

      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read this file."));
    reader.readAsDataURL(file);
  });

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export default function CustomerUploadsPage() {
  const { call, session, isCustomer } = useCustomerApi();
  const toast = useToast();
  const confirm = useConfirm();
  const userId = session?.user?.id ?? "anonymous";
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [relatedRequestId, setRelatedRequestId] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const loadUploads = useCallback(async (): Promise<UploadListData> =>
    listUploads(call, { page, limit: 10 }), [call, page]);

  const loadRequests = useCallback(async (): Promise<CollectionRequestListData> =>
    listCustomerRequests(call, { page: 1, limit: 100 }), [call]);

  const uploads = useCustomerResource<UploadListData>(
    `customer-uploads:${userId}:${page}`,
    loadUploads,
    isCustomer,
  );
  const requests = useCustomerResource<CollectionRequestListData>(
    `customer-upload-requests:${userId}`,
    loadRequests,
    isCustomer,
  );

  const uploadData = uploads.state.status === "success" ? uploads.state.data ?? null : null;
  const requestData = requests.state.status === "success" ? requests.state.data ?? null : null;

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    setFile(selected);
    setFileError("");
    setFormError("");
    setFormSuccess("");
  };

  const handleUpload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setFileError("");
    setFormError("");
    setFormSuccess("");

    let validationError = "";
    if (!file) {
      validationError = "Choose a file to upload.";
    } else if (!UPLOAD_ACCEPTED_TYPES.includes(file.type as (typeof UPLOAD_ACCEPTED_TYPES)[number])) {
      validationError = "Only JPEG, PNG, WebP, and PDF files are accepted.";
    } else if (file.size <= 0) {
      validationError = "This file is empty. Choose a non-empty file.";
    } else if (file.size > UPLOAD_MAX_BYTES) {
      validationError = "Files must be 5 MiB or smaller.";
    }

    if (validationError) {
      setFileError(validationError);
      setFormError(validationError);
      toast.error("Upload failed", validationError);
      return;
    }

    setBusy(true);
    try {
      const contentBase64 = await readFileAsBase64(file as File);
      await uploadFile(call, {
        fileName: (file as File).name,
        mimeType: (file as File).type,
        contentBase64,
        ...(relatedRequestId ? { relatedRequestId } : {}),
      });
      setFormSuccess("File uploaded successfully.");
      toast.success("File uploaded successfully.");
      setFile(null);
      setRelatedRequestId("");
      setFileError("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setPage(1);
      syncAfterCustomerRequestMutation();
      await uploads.refetch();
    } catch (uploadError) {
      const message = getApiMessage(uploadError, "Upload failed. Please try again.");
      setFormError(message);
      toast.error("Upload failed", message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (deletingId) return;
    const ok = await confirm({
      title: "Delete document?",
      description: `Delete "${name}"? This removes the file from your documents and cannot be undone.`,
      confirmLabel: "Delete",
      cancelLabel: "Cancel",
      tone: "danger",
    });
    if (!ok) return;
    setDeletingId(id);
    setFormError("");
    setFormSuccess("");
    try {
      await deleteUpload(call, id);
      setFormSuccess("Document deleted.");
      toast.success("Document deleted.");
      syncAfterCustomerRequestMutation();
      await uploads.refetch();
    } catch (deleteError) {
      const message = getApiMessage(deleteError, "Could not delete this document.");
      setFormError(message);
      toast.error("Document delete failed", message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <DashboardShell
      title="Documents"
      description="Upload supporting files and link them to one of your collection requests."
    >
      {formError && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700"
        >
          {formError}
        </div>
      )}
      {formSuccess && (
        <div
          role="status"
          className="mb-6 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-700"
        >
          {formSuccess}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <section className="eco-card p-6">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">Upload a file</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Accepted: JPEG, PNG, WebP, or PDF up to 5 MiB.
          </p>

          <form onSubmit={handleUpload} noValidate className="mt-5 space-y-5">
            <div>
              <label
                htmlFor="upload-file"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                File
              </label>
              <input
                ref={fileInputRef}
                id="upload-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={handleFileChange}
                disabled={!isCustomer || busy}
                aria-invalid={Boolean(fileError)}
                aria-describedby={fileError ? "upload-file-error" : undefined}
                className={`block w-full rounded-xl border bg-white p-2.5 text-sm text-gray-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--primary-soft)] file:px-3 file:py-2 file:text-sm file:font-semibold file:text-[var(--primary)] ${
                  fileError ? "border-red-400 bg-red-50/40" : "border-gray-300"
                }`}
              />
              <FieldError id="upload-file-error" message={fileError} />
              {file && (
                <p className="mt-2 text-sm text-gray-600">
                  {file.name} · {formatBytes(file.size)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="upload-request"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Link to request (optional)
              </label>
              <select
                id="upload-request"
                value={relatedRequestId}
                onChange={(event) => setRelatedRequestId(event.target.value)}
                disabled={!isCustomer || busy || requests.state.status === "error"}
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]"
              >
                <option value="">No specific request</option>
                {(requestData?.collectionRequests ?? []).map((request) => (
                  <option key={request.id} value={request.id}>
                    #{request.id.slice(-6)} · {request.wasteCategory?.name || "Request"}
                  </option>
                ))}
              </select>
              {requests.state.status === "loading" && (
                <SkeletonStatus label="Loading your requests" className="mt-2">
                  <Skeleton className="h-3 w-32" />
                </SkeletonStatus>
              )}
              {requests.state.status === "error" && (
                <p className="mt-1 text-xs text-red-600">
                  {requests.state.error ?? "Could not load requests."}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={!isCustomer || busy || !file}
              className="rounded-xl bg-[var(--primary)] px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "Uploading…" : "Upload document"}
            </button>
          </form>
        </section>

        <section className="eco-card p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Your documents</h2>
            <button
              type="button"
              onClick={() => void uploads.refetch()}
              className="rounded-lg border border-[var(--border)] bg-white px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]"
            >
              Refresh
            </button>
          </div>

          {uploads.state.status === "error" ? (
            <div className="mt-5">
              <ErrorState
                message={uploads.state.error ?? "Unable to load documents."}
                onRetry={() => void uploads.refetch()}
              />
            </div>
          ) : uploads.state.status === "loading" || !uploadData ? (
            <div className="mt-5">
              <CardListSkeleton count={3} variant="document" label="Loading documents" />
            </div>
          ) : uploadData.uploads.length === 0 ? (
            <div className="mt-5">
              <EmptyState
                title="No documents yet"
                description="Uploaded files appear here with their linked request, when applicable."
              />
            </div>
          ) : (
            <>
              <div className="mt-5 space-y-3">
                {uploadData.uploads.map((upload) => (
                  <div
                    key={upload.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <a
                          href={upload.url}
                          target="_blank"
                          rel="noreferrer"
                          className="break-all font-semibold text-[var(--primary)] hover:underline"
                        >
                          {upload.originalName}
                        </a>
                        <p className="mt-1 text-xs text-[var(--muted)]">
                          {upload.mimeType} · {formatBytes(upload.bytes)} ·{" "}
                          {formatDate(upload.createdAt)}
                        </p>
                        <p className="mt-1 text-xs text-[var(--muted)]">
                          {upload.relatedRequestId
                            ? `Request #${upload.relatedRequestId.slice(-6)}`
                            : "Not linked to a request"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDelete(upload.id, upload.originalName)}
                        disabled={deletingId === upload.id}
                        className="self-start rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        {deletingId === upload.id ? "Deleting…" : "Delete"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {(uploadData.pagination.hasPrevious || uploadData.pagination.hasNext) && (
                <nav
                  aria-label="Document pagination"
                  className="mt-6 flex items-center justify-center gap-4"
                >
                  <button
                    type="button"
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={!uploadData.pagination.hasPrevious}
                    className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <span className="text-sm text-gray-600">
                    {uploadData.pagination.page} / {uploadData.pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPage((current) => current + 1)}
                    disabled={!uploadData.pagination.hasNext}
                    className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
