import type { ApiRequestOptions } from "./api";

export const COLLECTION_STATUSES = [
  "PENDING",
  "REQUESTED",
  "APPROVED",
  "ASSIGNED",
  "SCHEDULED",
  "IN_PROGRESS",
  "COLLECTED",
  "AWAITING_PAYMENT",
  "PAID",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
] as const;

export type CollectionStatus = (typeof COLLECTION_STATUSES)[number];

export const REQUEST_PAYMENT_STATUSES = [
  "UNPAID",
  "PENDING",
  "PAID",
  "FAILED",
  "CANCELLED",
] as const;

export type RequestPaymentStatus = (typeof REQUEST_PAYMENT_STATUSES)[number];

export const QUANTITY_UNITS = ["kg", "lb", "tons", "liters", "pieces"] as const;

export type QuantityUnit = (typeof QUANTITY_UNITS)[number];

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
  imageUrl: string;
  pricePerUnit?: number | null;
  isActive: boolean;
}

export interface ServiceAreaSummary {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
}

export interface ActiveServiceArea {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ActiveCategory {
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

export interface RequestItem {
  wasteCategory: CategorySummary | null;
  quantity: number;
  unit: QuantityUnit;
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

export interface FeeLineItem {
  wasteCategoryId: string;
  categoryName: string;
  unit: QuantityUnit;
  actualCollectedWeight: number;
  pricePerUnit: number;
  lineTotal: number;
}

export interface FeeCalculation {
  calculatedAt: string;
  calculatedBy: string | null;
  currency: string;
  totalAmount: number;
  basis: "ACTUAL_COLLECTED_WEIGHT" | "MANUAL";
  lineItems: FeeLineItem[];
}

export interface CustomerOperatorSummary {
  id: string;
  name: string;
  email?: string;
}

export interface CollectionRequest {
  id: string;
  requestNumber?: string;
  wasteCategory: CategorySummary | null;
  items?: RequestItem[];
  serviceArea?: ServiceAreaSummary | null;
  assignedOperator?: CustomerOperatorSummary | null;
  wasteDetails: string;
  quantity: number;
  unit: QuantityUnit;
  pickupAddress: string;
  preferredPickupDate: string;
  preferredPickupTime: string;
  additionalNotes?: string;
  collectionStatus: CollectionStatus;
  estimatedAmount: number | null;
  finalAmount: number | null;
  feeCalculation?: FeeCalculation | null;
  paymentStatus?: RequestPaymentStatus;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  confirmedPickupDate?: string | null;
  confirmedPickupTime?: string | null;
  scheduleNotes?: string | null;
  scheduledAt?: string | null;
  scheduledBy?: string | null;
  actualWasteRecordedAt?: string | null;
  collectionProofImageUrl?: string | null;
  completedAt?: string | null;
  completedBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface CollectionRequestListData {
  collectionRequests: CollectionRequest[];
  pagination: Pagination;
}

export interface CategoryListData {
  categories: ActiveCategory[];
  pagination: Pagination;
}

export interface CheckoutData {
  collectionRequestId: string;
  paymentId: string;
  checkoutUrl: string;
  amount: number;
  currency: string;
  paymentStatus: string;
}

export interface CreateCollectionRequestItem {
  wasteCategory: string;
  quantity: number;
  unit: QuantityUnit;
  description?: string;
  imageUrl?: string;
}

export interface CreateCollectionRequestPayload {
  // Legacy single-category fields (still accepted by backend for backward compatibility)
  wasteCategory?: string;
  quantity?: number;
  unit?: QuantityUnit;
  // Preferred multi-category payload
  items?: CreateCollectionRequestItem[];
  serviceArea: string;
  wasteDetails: string;
  pickupAddress: string;
  preferredPickupDate: string;
  preferredPickupTime: string;
  additionalNotes?: string;
}

export type CustomerApiCall = <T>(
  endpoint: string,
  options?: ApiRequestOptions,
) => Promise<T>;

interface ListRequestParams {
  page: number;
  limit: number;
  status?: CollectionStatus;
  search?: string;
  sort?: "newest" | "oldest";
}

const buildQuery = (params: Record<string, string | number | undefined>) => {
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      query.set(key, String(value));
    }
  }

  const encoded = query.toString();
  return encoded ? `?${encoded}` : "";
};

// Backend caps `limit` at 100 for the active categories endpoint
// (see server category.validation.ts). We page through in the largest allowed
// chunk and follow the response pagination metadata so every active category is
// returned, even if the backend clamps the requested page size.
const ACTIVE_CATEGORIES_PAGE_SIZE = 100;
const ACTIVE_CATEGORIES_MAX_PAGES = 1000;

export const listActiveCategories = async (
  call: CustomerApiCall,
): Promise<ActiveCategory[]> => {
  const categories: ActiveCategory[] = [];
  const seenIds = new Set<string>();
  let page = 1;

  while (page <= ACTIVE_CATEGORIES_MAX_PAGES) {
    const response = await call<ApiEnvelope<CategoryListData>>(
      `/categories/active?page=${page}&limit=${ACTIVE_CATEGORIES_PAGE_SIZE}`,
    );
    const data = response.data;

    for (const category of data?.categories ?? []) {
      if (seenIds.has(category.id)) continue;
      seenIds.add(category.id);
      categories.push(category);
    }

    const pagination = data?.pagination;
    if (!pagination) break;

    const lastPage = Math.min(pagination.totalPages, ACTIVE_CATEGORIES_MAX_PAGES);
    const hasMorePages = pagination.hasNext || page < lastPage;
    if (!hasMorePages || page >= ACTIVE_CATEGORIES_MAX_PAGES) break;

    page += 1;
  }

  return categories;
};

export interface ServiceAreaListData {
  serviceAreas: ActiveServiceArea[];
  pagination: Pagination;
}

export const listActiveServiceAreas = async (
  call: CustomerApiCall,
): Promise<ActiveServiceArea[]> => {
  const firstPage = await call<ApiEnvelope<ServiceAreaListData>>(
    "/service-areas/active?page=1&limit=100",
  );
  const areas = [...firstPage.data.serviceAreas];
  const totalPages = firstPage.data.pagination.totalPages;

  for (let page = 2; page <= totalPages; page += 1) {
    const nextPage = await call<ApiEnvelope<ServiceAreaListData>>(
      `/service-areas/active?page=${page}&limit=100`,
    );
    areas.push(...nextPage.data.serviceAreas);
  }

  return areas;
};

export const listCustomerRequests = async (
  call: CustomerApiCall,
  params: ListRequestParams,
): Promise<CollectionRequestListData> => {
  const query = buildQuery({
    page: params.page,
    limit: params.limit,
    status: params.status,
    search: params.search?.trim() || undefined,
    sort: params.sort,
  });

  const response = await call<ApiEnvelope<CollectionRequestListData>>(
    `/customer/collection-requests${query}`,
  );

  return response.data;
};

export const getCustomerRequest = async (
  call: CustomerApiCall,
  id: string,
): Promise<CollectionRequest> => {
  const response = await call<ApiEnvelope<CollectionRequest>>(
    `/customer/collection-requests/${encodeURIComponent(id)}`,
  );

  return response.data;
};

export const createCustomerRequest = async (
  call: CustomerApiCall,
  payload: CreateCollectionRequestPayload,
): Promise<CollectionRequest> => {
  const response = await call<ApiEnvelope<CollectionRequest>>(
    "/customer/collection-requests",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );

  return response.data;
};

export const cancelCustomerRequest = async (
  call: CustomerApiCall,
  id: string,
): Promise<CollectionRequest> => {
  const response = await call<ApiEnvelope<CollectionRequest>>(
    `/customer/collection-requests/${encodeURIComponent(id)}/cancel`,
    {
      method: "POST",
      body: JSON.stringify({}),
    },
  );

  return response.data;
};

export const startCustomerCheckout = async (
  call: CustomerApiCall,
  id: string,
): Promise<CheckoutData> => {
  const response = await call<ApiEnvelope<CheckoutData>>(
    `/customer/collection-requests/${encodeURIComponent(id)}/pay`,
    {
      method: "POST",
      body: JSON.stringify({}),
    },
  );

  return response.data;
};

export interface ConfirmCheckoutData {
  collectionRequestId: string;
  paymentId: string;
  paymentStatus: string;
  requestPaymentStatus: string;
  confirmed: boolean;
}

export const confirmCustomerCheckout = async (
  call: CustomerApiCall,
  id: string,
  sessionId: string,
): Promise<ConfirmCheckoutData> => {
  const response = await call<ApiEnvelope<ConfirmCheckoutData>>(
    `/customer/collection-requests/${encodeURIComponent(id)}/confirm-payment`,
    {
      method: "POST",
      body: JSON.stringify({ sessionId }),
    },
  );

  return response.data;
};

export const PAYMENT_STATUSES = [
  "PENDING",
  "PROCESSING",
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
  "REFUNDED",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  role: "CUSTOMER";
  phoneNumber?: string | null;
  image?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPaymentRequestSummary {
  id: string;
  requestNumber?: string | null;
  collectionStatus: CollectionStatus | null;
  finalAmount: number | null;
  wasteCategoryName: string | null;
  pickupAddress: string | null;
}

export interface CustomerPayment {
  id: string;
  transactionId: string;
  paymentMethod: string;
  amount: number;
  currency: string;
  paymentStatus: PaymentStatus;
  refundReason?: "REFUND" | "CHARGEBACK" | null;
  refundedAt?: string | null;
  paidAt: string | null;
  createdAt: string;
  collectionRequest: CustomerPaymentRequestSummary | null;
}

export interface CustomerPaymentListData {
  payments: CustomerPayment[];
  pagination: Pagination;
}

export interface CustomerRecyclingResult {
  requestId: string;
  requestStatus: CollectionStatus;
  completedAt: string | null;
  categoryId: string | null;
  categoryName: string | null;
  unit: QuantityUnit;
  requestedQuantity: number;
  actualCollectedWeight: number | null;
  recyclableQuantity: number | null;
  nonRecyclableQuantity: number | null;
  processingStatus: "NOT_PROCESSED" | "PROCESSED";
  processedAt: string | null;
  recyclingCenterName: string | null;
  processingNotes: string | null;
}

export interface CustomerRecyclingResultListData {
  results: CustomerRecyclingResult[];
  pagination: Pagination;
}

export interface StatusCount {
  status: CollectionStatus;
  count: number;
}

export interface MonthlyCount {
  month: string;
  count: number;
}

export interface CustomerAnalyticsCategory {
  categoryId: string | null;
  categoryName: string;
  requestCount: number;
  recycledQuantity: number;
  nonRecyclableQuantity: number;
}

export interface CustomerAnalytics {
  summary: {
    totalRequests: number;
    completedRequests: number;
    pendingRequests: number;
    scheduledRequests: number;
    totalWasteCollected: number;
    totalPaid: number;
    totalRecycled: number;
    totalNonRecyclable: number;
  };
  statusBreakdown: StatusCount[];
  monthlyRequests: MonthlyCount[];
  monthlyWasteCollected: Array<{ month: string; amount: number }>;
  monthlyRevenue: Array<{ month: string; amount: number }>;
  categoryBreakdown: CustomerAnalyticsCategory[];
  areaBreakdown: Array<{
    areaId: string | null;
    areaName: string;
    requestCount: number;
    collectedWeight: number;
    recycledQuantity: number;
    nonRecyclableQuantity: number;
  }>;
  recyclingCenterPerformance: Array<{
    centerName: string;
    processedItems: number;
    recycledQuantity: number;
    nonRecyclableQuantity: number;
    totalProcessedQuantity: number;
    lastProcessedAt: string | null;
  }>;
}

export const getCustomerProfile = async (
  call: CustomerApiCall,
): Promise<CustomerProfile> => {
  const response = await call<ApiEnvelope<CustomerProfile>>("/customer/profile");
  return response.data;
};

export interface UpdateCustomerProfilePayload {
  name?: string;
  phoneNumber?: string;
  image?: string | null;
}

export const updateCustomerProfile = async (
  call: CustomerApiCall,
  payload: UpdateCustomerProfilePayload,
): Promise<CustomerProfile> => {
  const response = await call<ApiEnvelope<CustomerProfile>>("/customer/profile", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return response.data;
};

export const listCustomerPayments = async (
  call: CustomerApiCall,
  params: { page: number; limit: number; status?: PaymentStatus; sort?: "newest" | "oldest" },
): Promise<CustomerPaymentListData> => {
  const response = await call<ApiEnvelope<CustomerPaymentListData>>(
    `/customer/payments${buildQuery(params)}`,
  );
  return response.data;
};

export const listCustomerRecyclingResults = async (
  call: CustomerApiCall,
  params: { page: number; limit: number; sort?: "newest" | "oldest" },
): Promise<CustomerRecyclingResultListData> => {
  const response = await call<ApiEnvelope<CustomerRecyclingResultListData>>(
    `/customer/recycling-results${buildQuery(params)}`,
  );
  return response.data;
};

export const getCustomerAnalytics = async (
  call: CustomerApiCall,
): Promise<CustomerAnalytics> => {
  const response = await call<ApiEnvelope<CustomerAnalytics>>(
    "/customer/analytics",
  );
  return response.data;
};

