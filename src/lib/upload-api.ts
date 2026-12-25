import type { ApiRequestOptions } from "./api";
import type { ApiEnvelope, CustomerApiCall, Pagination } from "./customer-api";

export type UploadApiCall = CustomerApiCall;

export interface UploadRecord {
  id: string;
  url: string;
  publicId: string;
  originalName: string;
  mimeType: string;
  bytes: number;
  relatedRequestId: string | null;
  createdAt: string;
}

export interface UploadListData {
  uploads: UploadRecord[];
  pagination: Pagination;
}

export interface UploadFileInput {
  fileName: string;
  mimeType: string;
  contentBase64: string;
  relatedRequestId?: string;
}

export const uploadFile = async (
  call: UploadApiCall,
  payload: UploadFileInput,
): Promise<UploadRecord> => {
  const options: ApiRequestOptions = {
    method: "POST",
    body: JSON.stringify(payload),
  };
  const response = await call<ApiEnvelope<{ upload: UploadRecord }>>(
    "/uploads",
    options,
  );
  return response.data.upload;
};

export const listUploads = async (
  call: UploadApiCall,
  params: { page: number; limit: number; relatedRequestId?: string },
): Promise<UploadListData> => {
  const query = new URLSearchParams();
  query.set("page", String(params.page));
  query.set("limit", String(params.limit));
  if (params.relatedRequestId) {
    query.set("relatedRequestId", params.relatedRequestId);
  }

  const response = await call<ApiEnvelope<UploadListData>>(
    `/uploads?${query.toString()}`,
  );
  return response.data;
};

export const deleteUpload = async (
  call: UploadApiCall,
  id: string,
): Promise<{ id: string }> => {
  const response = await call<ApiEnvelope<{ id: string }>>(
    `/uploads/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  return response.data;
};

export const UPLOAD_ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export const IMAGE_ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Validates an image selected for upload before any network request is made.
 * Returns an error message when invalid, or null when the file is acceptable.
 */
export const validateImageFile = (file: File): string | null => {
  if (!(IMAGE_ACCEPTED_TYPES as readonly string[]).includes(file.type)) {
    return "Image must be a JPG, PNG, or WebP file.";
  }
  if (file.size <= 0) {
    return "Image file is empty.";
  }
  if (file.size > UPLOAD_MAX_BYTES) {
    return "Image must be 5 MiB or smaller.";
  }
  return null;
};

export const fileToBase64 = (file: File): Promise<string> =>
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
