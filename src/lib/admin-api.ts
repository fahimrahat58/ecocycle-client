import type { ApiRequestOptions } from "./api";
import type { Pagination } from "./customer-api";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export type AdminApiCall = <T>(
  endpoint: string,
  options?: ApiRequestOptions,
) => Promise<T>;

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  acceptedWaste: string[];
  imageUrl: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryListData {
  categories: AdminCategory[];
  pagination: Pagination;
}

export interface AdminOperator {
  id: string;
  name: string;
  email: string;
  role: "OPERATOR";
}

export interface OperatorListData {
  operators: AdminOperator[];
  pagination: Pagination;
}

export interface DeleteCategoryResult {
  action: "deleted" | "deactivated";
  referenceCount: number;
  category: AdminCategory | null;
}

export interface CategoryPayload {
  name: string;
  slug: string;
  description: string;
  acceptedWaste: string[];
  imageUrl: string;
  isActive?: boolean;
}

const buildQuery = (
  params: Record<string, string | number | boolean | undefined>,
) => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      query.set(key, String(value));
    }
  }
  const encoded = query.toString();
  return encoded ? `?${encoded}` : "";
};

export const listAdminCategories = async (
  call: AdminApiCall,
  params: {
    page: number;
    limit: number;
    search?: string;
    status?: "active" | "inactive";
  },
): Promise<CategoryListData> => {
  const response = await call<ApiEnvelope<CategoryListData>>(
    `/admin/categories${buildQuery(params)}`,
  );
  return response.data;
};

export const getAdminCategory = async (
  call: AdminApiCall,
  id: string,
): Promise<AdminCategory> => {
  const response = await call<ApiEnvelope<AdminCategory>>(
    `/admin/categories/${encodeURIComponent(id)}`,
  );
  return response.data;
};

export const createAdminCategory = async (
  call: AdminApiCall,
  payload: CategoryPayload,
): Promise<AdminCategory> => {
  const response = await call<ApiEnvelope<AdminCategory>>("/admin/categories", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return response.data;
};

export const updateAdminCategory = async (
  call: AdminApiCall,
  id: string,
  payload: Partial<CategoryPayload>,
): Promise<AdminCategory> => {
  const response = await call<ApiEnvelope<AdminCategory>>(
    `/admin/categories/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );
  return response.data;
};

export const setAdminCategoryStatus = async (
  call: AdminApiCall,
  id: string,
  isActive: boolean,
): Promise<AdminCategory> => {
  const response = await call<ApiEnvelope<AdminCategory>>(
    `/admin/categories/${encodeURIComponent(id)}/status`,
    { method: "PATCH", body: JSON.stringify({ isActive }) },
  );
  return response.data;
};

export const deleteAdminCategory = async (
  call: AdminApiCall,
  id: string,
): Promise<DeleteCategoryResult> => {
  const response = await call<ApiEnvelope<DeleteCategoryResult>>(
    `/admin/categories/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  return response.data;
};

export const listAdminOperators = async (
  call: AdminApiCall,
  params: { page: number; limit: number; search?: string },
): Promise<OperatorListData> => {
  const response = await call<ApiEnvelope<OperatorListData>>(
    `/admin/operators${buildQuery(params)}`,
  );
  return response.data;
};

export const assignOperatorToRequest = async (
  call: AdminApiCall,
  requestId: string,
  operatorId: string,
): Promise<unknown> => {
  const response = await call<ApiEnvelope<unknown>>(
    `/admin/collection-requests/${encodeURIComponent(requestId)}/assign`,
    { method: "POST", body: JSON.stringify({ operatorId }) },
  );
  return response.data;
};

export const reassignOperatorToRequest = async (
  call: AdminApiCall,
  requestId: string,
  operatorId: string,
): Promise<unknown> => {
  const response = await call<ApiEnvelope<unknown>>(
    `/admin/collection-requests/${encodeURIComponent(requestId)}/reassign`,
    { method: "POST", body: JSON.stringify({ operatorId }) },
  );
  return response.data;
};

export const setRequestFinalAmount = async (
  call: AdminApiCall,
  requestId: string,
  finalAmount: number,
): Promise<unknown> => {
  const response = await call<ApiEnvelope<unknown>>(
    `/admin/collection-requests/${encodeURIComponent(requestId)}/final-amount`,
    { method: "PATCH", body: JSON.stringify({ finalAmount }) },
  );
  return response.data;
};
