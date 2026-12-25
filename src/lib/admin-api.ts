import type { ApiRequestOptions } from "./api";
import type {
  CollectionStatus,
  MonthlyCount,
  Pagination,
  PaymentStatus,
  RequestPaymentStatus,
  StatusCount,
} from "./customer-api";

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
  pricePerUnit?: number | null;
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
  isActive: boolean;
  phoneNumber?: string;
  createdAt?: string;
  updatedAt?: string;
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
  pricePerUnit?: number | null;
  isActive?: boolean;
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email?: string;
  phoneNumber?: string;
}

export interface AdminOperatorSummary {
  id: string;
  name: string;
  email: string;
  role: "OPERATOR";
  isActive?: boolean;
  phoneNumber?: string;
}

export interface AdminCategorySummary {
  id: string;
  name: string;
  slug: string;
  imageUrl: string;
  pricePerUnit?: number | null;
  isActive: boolean;
}

export interface AdminServiceAreaSummary {
  id: string;
  name: string;
  cityOrDistrict?: string;
  description?: string;
  isActive: boolean;
}

export interface AdminRequestItemSummary {
  categoryName: string;
  categoryImageUrl: string | null;
  quantity: number;
  unit: "kg" | "lb" | "tons" | "liters" | "pieces";
  estimatedWeight: number | null;
  actualCollectedWeight: number | null;
}

export interface AdminCollectionRequest {
  id: string;
  customer: AdminUserSummary | null;
  wasteCategory: AdminCategorySummary | null;
  serviceArea?: AdminServiceAreaSummary | null;
  assignedOperator: AdminOperatorSummary | null;
  collectionStatus: CollectionStatus;
  paymentStatus: RequestPaymentStatus;
  estimatedAmount: number | null;
  finalAmount: number | null;
  quantity: number;
  unit: "kg" | "lb" | "tons" | "liters" | "pieces";
  itemSummary?: AdminRequestItemSummary[];
  estimatedWeight?: number | null;
  actualWeight?: number | null;
  pickupAddress: string;
  preferredPickupDate: string;
  preferredPickupTime: string;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  confirmedPickupDate?: string | null;
  confirmedPickupTime?: string | null;
  scheduledAt?: string | null;
  scheduledBy?: string | null;
  actualWasteRecordedAt?: string | null;
  collectionProofImageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminRequestItem {
  wasteCategory: AdminCategorySummary | null;
  quantity: number;
  unit: "kg" | "lb" | "tons" | "liters" | "pieces";
  description?: string | null;
  imageUrl?: string | null;
  estimatedPricePerUnit?: number | null;
  estimatedLineTotal?: number | null;
  actualCollectedWeight: number | null;
  recyclableQuantity: number | null;
  nonRecyclableQuantity: number | null;
  processingStatus: "NOT_PROCESSED" | "PROCESSED";
  processedAt: string | null;
  processedBy: string | null;
  processingNotes: string | null;
  recyclingCenterName: string | null;
  collectedAt: string | null;
  collectionNotes: string | null;
}

export interface AdminFeeLineItem {
  wasteCategoryId: string;
  categoryName: string;
  unit: "kg" | "lb" | "tons" | "liters" | "pieces";
  actualCollectedWeight: number;
  pricePerUnit: number;
  lineTotal: number;
}

export interface AdminFeeCalculation {
  calculatedAt: string;
  calculatedBy: string | null;
  currency: string;
  totalAmount: number;
  basis: "ACTUAL_COLLECTED_WEIGHT" | "MANUAL";
  lineItems: AdminFeeLineItem[];
}

export interface AdminCollectionRequestDetail extends AdminCollectionRequest {
  wasteDetails: string;
  additionalNotes?: string;
  items?: AdminRequestItem[];
  feeCalculation?: AdminFeeCalculation | null;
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
  transactionId?: string | null;
  paymentMethod?: string | null;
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
  requestedRequests?: number;
  approvedRequests?: number;
  assignedRequests: number;
  inProgressRequests: number;
  collectedRequests: number;
  completedRequests?: number;
  cancelledRequests?: number;
  rejectedRequests?: number;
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

export interface AdminOperatorListParams {
  page: number;
  limit: number;
  search?: string;
  active?: "true" | "false";
  activeOnly?: "true" | "false";
  sort?: "newest" | "oldest" | "name_asc" | "name_desc" | "status_asc" | "status_desc";
}

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  image?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  stats: {
    totalRequests: number;
    completedRequests: number;
    totalPaid: number;
  };
}

export interface CustomerListData {
  customers: AdminCustomer[];
  pagination: Pagination;
}

export interface AdminCustomerListParams {
  page: number;
  limit: number;
  search?: string;
  status?: "active" | "inactive" | "all";
  sort?: "newest" | "oldest" | "name_asc" | "name_desc" | "requests_desc" | "requests_asc";
}

export const listAdminCustomers = async (
  call: AdminApiCall,
  params: AdminCustomerListParams,
): Promise<CustomerListData> => {
  const response = await call<ApiEnvelope<CustomerListData>>(
    `/admin/customers${buildQuery(params)}`,
  );
  return response.data;
};

export const getAdminCustomer = async (
  call: AdminApiCall,
  id: string,
): Promise<AdminCustomer> => {
  const response = await call<ApiEnvelope<AdminCustomer>>(
    `/admin/customers/${encodeURIComponent(id)}`,
  );
  return response.data;
};

export interface AdminOperatorDetail {
  operator: AdminOperator;
  stats: {
    totalAssigned: number;
    activeAssignments: number;
    collectedAssignments: number;
    completedAssignments: number;
  };
}

export interface CreateOperatorPayload {
  name: string;
  email: string;
  password: string;
  phoneNumber?: string;
}

export interface UpdateOperatorPayload {
  name?: string;
  email?: string;
  phoneNumber?: string | null;
}

export const listAdminOperators = async (
  call: AdminApiCall,
  params: AdminOperatorListParams,
): Promise<OperatorListData> => {
  const response = await call<ApiEnvelope<OperatorListData>>(
    `/admin/operators${buildQuery(params)}`,
  );
  return response.data;
};

export const getAdminOperator = async (call: AdminApiCall, id: string): Promise<AdminOperatorDetail> => {
  const response = await call<ApiEnvelope<AdminOperatorDetail>>(
    `/admin/operators/${encodeURIComponent(id)}`,
  );
  return response.data;
};

export const createAdminOperator = async (call: AdminApiCall, payload: CreateOperatorPayload): Promise<AdminOperator> => {
  const response = await call<ApiEnvelope<AdminOperator>>("/admin/operators", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return response.data;
};

export const updateAdminOperator = async (call: AdminApiCall, id: string, payload: UpdateOperatorPayload): Promise<AdminOperator> => {
  const response = await call<ApiEnvelope<AdminOperator>>(
    `/admin/operators/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );
  return response.data;
};

export const setAdminOperatorActive = async (call: AdminApiCall, id: string, isActive: boolean): Promise<AdminOperator> => {
  const response = await call<ApiEnvelope<AdminOperator>>(
    `/admin/operators/${encodeURIComponent(id)}/active`,
    { method: "PATCH", body: JSON.stringify({ isActive }) },
  );
  return response.data;
};

export const deleteAdminOperator = async (
  call: AdminApiCall,
  id: string,
): Promise<{ action: "deleted" | "deactivated"; operatorId: string; referenceCount: number }> => {
  const response = await call<ApiEnvelope<{ action: "deleted" | "deactivated"; operatorId: string; referenceCount: number }>>(
    `/admin/operators/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  return response.data;
};

export const listAdminOperatorAssignments = async (
  call: AdminApiCall,
  operatorId: string,
  params: { page: number; limit: number; status?: CollectionStatus },
) => {
  const response = await call<ApiEnvelope<{ assignments: AdminCollectionRequest[]; pagination: Pagination }>>(
    `/admin/operators/${encodeURIComponent(operatorId)}/assignments${buildQuery(params)}`,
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
  sort?: "newest" | "oldest";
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

export type AdminPaymentSort = "newest" | "oldest" | "amount_desc" | "amount_asc";

export interface AdminPaymentListParams {
  page: number;
  limit: number;
  search?: string;
  paymentStatus?: AdminPaymentStatus;
  currency?: string;
  createdFrom?: string;
  createdTo?: string;
  sort?: AdminPaymentSort;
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

export const recordAdminCollectedWeights = async (
  call: AdminApiCall,
  requestId: string,
  items: Array<{ wasteCategory: string; actualCollectedWeight: number; collectionNotes?: string }>,
): Promise<AdminCollectionRequestDetail> => {
  const response = await call<ApiEnvelope<AdminCollectionRequestDetail>>(
    `/admin/collection-requests/${encodeURIComponent(requestId)}/collected-weights`,
    { method: "POST", body: JSON.stringify({ items }) },
  );
  return response.data;
};

export const processAdminCollectionItems = async (
  call: AdminApiCall,
  requestId: string,
  items: Array<{ wasteCategory: string; recyclableQuantity: number; nonRecyclableQuantity: number; processingNotes?: string; recyclingCenterName?: string }>,
): Promise<AdminCollectionRequestDetail> => {
  const response = await call<ApiEnvelope<AdminCollectionRequestDetail>>(
    `/admin/collection-requests/${encodeURIComponent(requestId)}/process-items`,
    { method: "POST", body: JSON.stringify({ items }) },
  );
  return response.data;
};

export const calculateAdminCollectionFee = async (
  call: AdminApiCall,
  requestId: string,
): Promise<AdminCollectionRequestDetail> => {
  const response = await call<ApiEnvelope<AdminCollectionRequestDetail>>(
    `/admin/collection-requests/${encodeURIComponent(requestId)}/calculate-fee`,
    { method: "POST", body: JSON.stringify({}) },
  );
  return response.data;
};

export const completeAdminCollectionRequest = async (
  call: AdminApiCall,
  requestId: string,
): Promise<AdminCollectionRequestDetail> => {
  const response = await call<ApiEnvelope<AdminCollectionRequestDetail>>(
    `/admin/collection-requests/${encodeURIComponent(requestId)}/complete`,
    { method: "POST", body: JSON.stringify({}) },
  );
  return response.data;
};

export const approveAdminCollectionRequest = async (
  call: AdminApiCall,
  requestId: string,
  payload: { operatorId: string },
): Promise<AdminCollectionRequestDetail> => {
  const response = await call<ApiEnvelope<AdminCollectionRequestDetail>>(
    `/admin/collection-requests/${encodeURIComponent(requestId)}/approve`,
    { method: "POST", body: JSON.stringify(payload) },
  );
  return response.data;
};

export const rejectAdminCollectionRequest = async (
  call: AdminApiCall,
  requestId: string,
  reason: string,
): Promise<AdminCollectionRequestDetail> => {
  const response = await call<ApiEnvelope<AdminCollectionRequestDetail>>(
    `/admin/collection-requests/${encodeURIComponent(requestId)}/reject`,
    { method: "POST", body: JSON.stringify({ reason }) },
  );
  return response.data;
};

export interface AdminServiceArea {
  id: string;
  name: string;
  cityOrDistrict?: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceAreaListData {
  serviceAreas: AdminServiceArea[];
  pagination: Pagination;
}

export interface ServiceAreaPayload {
  name: string;
  cityOrDistrict?: string;
  description?: string;
  isActive?: boolean;
}

export const listAdminServiceAreas = async (
  call: AdminApiCall,
  params: { page: number; limit: number; search?: string; status?: "active" | "inactive" },
): Promise<ServiceAreaListData> => {
  const response = await call<ApiEnvelope<ServiceAreaListData>>(
    `/admin/service-areas${buildQuery(params)}`,
  );
  return response.data;
};

export const createAdminServiceArea = async (call: AdminApiCall, payload: ServiceAreaPayload): Promise<AdminServiceArea> => {
  const response = await call<ApiEnvelope<AdminServiceArea>>("/admin/service-areas", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return response.data;
};

export const updateAdminServiceArea = async (call: AdminApiCall, id: string, payload: Partial<ServiceAreaPayload>): Promise<AdminServiceArea> => {
  const response = await call<ApiEnvelope<AdminServiceArea>>(
    `/admin/service-areas/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );
  return response.data;
};

export const setAdminServiceAreaStatus = async (call: AdminApiCall, id: string, isActive: boolean): Promise<AdminServiceArea> => {
  const response = await call<ApiEnvelope<AdminServiceArea>>(
    `/admin/service-areas/${encodeURIComponent(id)}/status`,
    { method: "PATCH", body: JSON.stringify({ isActive }) },
  );
  return response.data;
};

export const deleteAdminServiceArea = async (call: AdminApiCall, id: string): Promise<{ action: string; serviceAreaId: string }> => {
  const response = await call<ApiEnvelope<{ action: string; serviceAreaId: string }>>(
    `/admin/service-areas/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  return response.data;
};

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  relatedRequest: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminRecyclingCenter {
  id: string;
  name: string;
  address?: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RecyclingCenterListData {
  recyclingCenters: AdminRecyclingCenter[];
  pagination: Pagination;
}

export interface RecyclingCenterPayload {
  name: string;
  address?: string;
  description?: string;
  isActive?: boolean;
}

export const listAdminRecyclingCenters = async (
  call: AdminApiCall,
  params: { page: number; limit: number; search?: string; status?: "active" | "inactive" },
): Promise<RecyclingCenterListData> => {
  const response = await call<ApiEnvelope<RecyclingCenterListData>>(
    `/admin/recycling-centers${buildQuery(params)}`,
  );
  return response.data;
};

export const createAdminRecyclingCenter = async (
  call: AdminApiCall,
  payload: RecyclingCenterPayload,
): Promise<AdminRecyclingCenter> => {
  const response = await call<ApiEnvelope<AdminRecyclingCenter>>(
    "/admin/recycling-centers",
    { method: "POST", body: JSON.stringify(payload) },
  );
  return response.data;
};

export const updateAdminRecyclingCenter = async (
  call: AdminApiCall,
  id: string,
  payload: Partial<RecyclingCenterPayload>,
): Promise<AdminRecyclingCenter> => {
  const response = await call<ApiEnvelope<AdminRecyclingCenter>>(
    `/admin/recycling-centers/${encodeURIComponent(id)}`,
    { method: "PATCH", body: JSON.stringify(payload) },
  );
  return response.data;
};

export const setAdminRecyclingCenterStatus = async (
  call: AdminApiCall,
  id: string,
  isActive: boolean,
): Promise<AdminRecyclingCenter> => {
  const response = await call<ApiEnvelope<AdminRecyclingCenter>>(
    `/admin/recycling-centers/${encodeURIComponent(id)}/status`,
    { method: "PATCH", body: JSON.stringify({ isActive }) },
  );
  return response.data;
};

export const deleteAdminRecyclingCenter = async (
  call: AdminApiCall,
  id: string,
): Promise<{ action: string; recyclingCenterId: string }> => {
  const response = await call<ApiEnvelope<{ action: string; recyclingCenterId: string }>>(
    `/admin/recycling-centers/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
  return response.data;
};

export interface NotificationListData {
  notifications: AppNotification[];
  unreadCount: number;
  pagination: Pagination;
}

export const listMyNotifications = async (
  call: AdminApiCall,
  params: { page: number; limit: number; unreadOnly?: "true" | "false" },
): Promise<NotificationListData> => {
  const response = await call<ApiEnvelope<NotificationListData>>(
    `/notifications${buildQuery(params)}`,
  );
  return response.data;
};

export const markNotificationRead = async (call: AdminApiCall, id: string): Promise<AppNotification> => {
  const response = await call<ApiEnvelope<AppNotification>>(
    `/notifications/${encodeURIComponent(id)}/read`,
    { method: "PATCH" },
  );
  return response.data;
};

export const markAllNotificationsRead = async (call: AdminApiCall): Promise<{ updatedCount: number }> => {
  const response = await call<ApiEnvelope<{ updatedCount: number }>>("/notifications/read-all", { method: "PATCH" });
  return response.data;
};

export interface AdminAnalyticsCategory {
  categoryId: string | null;
  categoryName: string;
  requestCount: number;
  collectedWeight: number;
}

export interface AdminAnalyticsPayment {
  status: PaymentStatus;
  count: number;
  amount: number;
}

export interface AreaWasteStat {
  areaId: string | null;
  areaName: string;
  requestCount: number;
  collectedWeight: number;
  recycledQuantity: number;
  nonRecyclableQuantity: number;
}

export interface RecyclingCenterStat {
  centerName: string;
  processedItems: number;
  recycledQuantity: number;
  nonRecyclableQuantity: number;
  totalProcessedQuantity: number;
  lastProcessedAt: string | null;
}

export interface AdminAnalytics {
  summary: {
    totalCustomers: number;
    totalRequests: number;
    pendingRequests: number;
    scheduledRequests: number;
    completedRequests: number;
    collectedRequests: number;
    paidRequests: number;
    totalWasteCollected: number;
    totalRecycledWaste: number;
    totalNonRecyclableWaste: number;
    totalRevenue: number;
    totalOperators: number;
    activeCategories: number;
  };
  statusBreakdown: StatusCount[];
  monthlyRequests: MonthlyCount[];
  monthlyRevenue: Array<{ month: string; amount: number }>;
  monthlyWasteCollected: Array<{ month: string; amount: number }>;
  categoryBreakdown: AdminAnalyticsCategory[];
  paymentBreakdown: AdminAnalyticsPayment[];
  areaBreakdown: AreaWasteStat[];
  recyclingCenterPerformance: RecyclingCenterStat[];
}

export const getAdminAnalytics = async (
  call: AdminApiCall,
): Promise<AdminAnalytics> => {
  const response = await call<ApiEnvelope<AdminAnalytics>>("/admin/analytics");
  return response.data;
};

