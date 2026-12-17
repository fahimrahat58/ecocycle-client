import type { ApiRequestOptions } from "./api";
import type { CollectionStatus, Pagination, RequestPaymentStatus } from "./customer-api";

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export type AdminApiCall = <T>(
  endpoint: string,
  options?: ApiRequestOptions,
) => Promise<T>;

export type AdminPaymentStatus = "PENDING" | "SUCCEEDED" | "FAILED" | "CANCELLED";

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

export interface AdminUserSummary {
  id: string;
  name: string;
  email?: string;
}

export interface AdminOperatorSummary {
  id: string;
  name: string;
  email: string;
  role: "OPERATOR";
}

export interface AdminCategorySummary {
  id: string;
  name: string;
  slug: string;
  imageUrl: string;
  isActive: boolean;
}

export interface AdminCollectionRequest {
  id: string;
  customer: AdminUserSummary | null;
  wasteCategory: AdminCategorySummary | null;
  assignedOperator: AdminOperatorSummary | null;
  collectionStatus: CollectionStatus;
  paymentStatus: RequestPaymentStatus;
  estimatedAmount: number | null;
  finalAmount: number | null;
  quantity: number;
  unit: "KG" | "TON";
  pickupAddress: string;
  preferredPickupDate: string;
  preferredPickupTime: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCollectionRequestDetail extends AdminCollectionRequest {
  wasteDetails: string;
  additionalNotes?: string;
}

export interface AdminCollectionRequestListData {
  collectionRequests: AdminCollectionRequest[];
  pagination: Pagination;
}

export interface AdminPaymentCollectionRequestSummary {
  id: string;
  collectionStatus: CollectionStatus | null;
  paymentStatus: RequestPaymentStatus | null;
  finalAmount: number | null;
  pickupAddress: string | null;
  preferredPickupDate: string | null;
}

export interface AdminPayment {
  id: string;
  customer: AdminUserSummary | null;
  collectionRequest: AdminPaymentCollectionRequestSummary | null;
  amount: number;
  currency: string;
  paymentStatus: AdminPaymentStatus;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPaymentListData {
  payments: AdminPayment[];
  pagination: Pagination;
}

export interface AdminDashboardStats {
  totalCollectionRequests: number;
  pendingRequests: number;
  assignedRequests: number;
  inProgressRequests: number;
  collectedRequests: number;
  paidRequests: number;
  paidPayments: number;
  totalOperators: number;
  activeWasteCategories: number;
}

const buildQuery = (params: object) => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(
    params as Record<string, string | number | boolean | undefined>,
  )) {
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

export interface AdminCollectionRequestListParams {
  page: number;
  limit: number;
  search?: string;
  collectionStatus?: CollectionStatus;
  paymentStatus?: RequestPaymentStatus;
  category?: string;
  assignedOperator?: string;
}

export const listAdminCollectionRequests = async (
  call: AdminApiCall,
  params: AdminCollectionRequestListParams,
): Promise<AdminCollectionRequestListData> => {
  const response = await call<ApiEnvelope<AdminCollectionRequestListData>>(
    `/admin/collection-requests${buildQuery(params)}`,
  );
  return response.data;
};

export const getAdminCollectionRequest = async (
  call: AdminApiCall,
  id: string,
): Promise<AdminCollectionRequestDetail> => {
  const response = await call<ApiEnvelope<AdminCollectionRequestDetail>>(
    `/admin/collection-requests/${encodeURIComponent(id)}`,
  );
  return response.data;
};

export interface AdminPaymentListParams {
  page: number;
  limit: number;
  search?: string;
  paymentStatus?: AdminPaymentStatus;
  currency?: string;
  createdFrom?: string;
  createdTo?: string;
}

export const listAdminPayments = async (
  call: AdminApiCall,
  params: AdminPaymentListParams,
): Promise<AdminPaymentListData> => {
  const response = await call<ApiEnvelope<AdminPaymentListData>>(
    `/admin/payments${buildQuery(params)}`,
  );
  return response.data;
};

export const getAdminPayment = async (
  call: AdminApiCall,
  id: string,
): Promise<AdminPayment> => {
  const response = await call<ApiEnvelope<AdminPayment>>(
    `/admin/payments/${encodeURIComponent(id)}`,
  );
  return response.data;
};

export const getAdminDashboardStats = async (
  call: AdminApiCall,
): Promise<AdminDashboardStats> => {
  const response = await call<ApiEnvelope<AdminDashboardStats>>(
    "/admin/dashboard/stats",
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
