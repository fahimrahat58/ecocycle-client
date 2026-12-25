import type { ApiRequestOptions } from "./api";
import type {
  CollectionRequest,
  CollectionStatus,
  MonthlyCount,
  Pagination,
  StatusCount,
} from "./customer-api";

export interface OperatorCustomerSummary {
  id: string;
  name: string;
  email?: string;
}

export interface OperatorSummary {
  id: string;
  name: string;
  email: string;
  role: "OPERATOR";
}

export interface OperatorAssignment extends CollectionRequest {
  requestNumber?: string;
  customer: OperatorCustomerSummary | null;
  assignedOperator: OperatorSummary | null;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface OperatorAssignmentListData {
  assignments: OperatorAssignment[];
  pagination: Pagination;
}

export type OperatorApiCall = <T>(
  endpoint: string,
  options?: ApiRequestOptions,
) => Promise<T>;

interface ListAssignmentsParams {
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

export const listOperatorAssignments = async (
  call: OperatorApiCall,
  params: ListAssignmentsParams,
): Promise<OperatorAssignmentListData> => {
  const query = buildQuery({
    page: params.page,
    limit: params.limit,
    status: params.status,
    search: params.search,
    sort: params.sort,
  });

  const response = await call<ApiEnvelope<OperatorAssignmentListData>>(
    `/operator/collection-requests${query}`,
  );

  return response.data;
};

// Fetches every page of the operator's own assignments (capped page size is
// 100 server-side) so client-side workflow views never miss records beyond
// page 1.
export const listAllOperatorAssignments = async (
  call: OperatorApiCall,
): Promise<OperatorAssignment[]> => {
  const assignments: OperatorAssignment[] = [];
  const seen = new Set<string>();
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages && page <= 1000) {
    const data = await listOperatorAssignments(call, { page, limit: 100 });
    for (const assignment of data.assignments ?? []) {
      if (seen.has(assignment.id)) continue;
      seen.add(assignment.id);
      assignments.push(assignment);
    }
    totalPages = data.pagination?.totalPages ?? 1;
    if (!data.pagination?.hasNext && page >= totalPages) break;
    page += 1;
  }

  return assignments;
};

export const getOperatorAssignment = async (
  call: OperatorApiCall,
  id: string,
): Promise<OperatorAssignment> => {
  const response = await call<ApiEnvelope<OperatorAssignment>>(
    `/operator/collection-requests/${encodeURIComponent(id)}`,
  );

  return response.data;
};

export interface CollectedWeightInput {
  wasteCategory: string;
  actualCollectedWeight: number;
  collectionNotes?: string;
}

export interface RecordCollectedWeightsPayload {
  items: CollectedWeightInput[];
  actualWasteRecordedAt?: string;
  collectionProofImageUrl?: string | null;
}

export const recordOperatorCollectedWeights = async (
  call: OperatorApiCall,
  id: string,
  payload: RecordCollectedWeightsPayload,
): Promise<OperatorAssignment> => {
  const response = await call<ApiEnvelope<OperatorAssignment>>(
    `/operator/collection-requests/${encodeURIComponent(id)}/collected-weights`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return response.data;
};

export interface ProcessItemInput {
  wasteCategory: string;
  recyclableQuantity: number;
  nonRecyclableQuantity: number;
  processingNotes?: string;
  recyclingCenterName?: string;
}

export const processOperatorRequestItems = async (
  call: OperatorApiCall,
  id: string,
  items: ProcessItemInput[],
): Promise<OperatorAssignment> => {
  const response = await call<ApiEnvelope<OperatorAssignment>>(
    `/operator/collection-requests/${encodeURIComponent(id)}/process-items`,
    {
      method: "POST",
      body: JSON.stringify({ items }),
    },
  );
  return response.data;
};

export interface OperatorAnalyticsCategory {
  categoryId: string | null;
  categoryName: string;
  assignmentCount?: number;
  requestCount?: number;
  collectedWeight: number;
}

export interface OperatorAnalytics {
  summary: {
    totalAssignments: number;
    newAssignments: number;
    scheduledAssignments: number;
    completedAssignments: number;
    collectedAssignments: number;
    awaitingPaymentAssignments?: number;
    paidAssignments?: number;
    inProgressAssignments: number;
    totalCollectedWeight: number;
  };
  statusBreakdown: StatusCount[];
  monthlyAssignments: MonthlyCount[];
  monthlyWasteCollected: Array<{ month: string; amount: number }>;
  categoryBreakdown: OperatorAnalyticsCategory[];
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

export const getOperatorAnalytics = async (
  call: OperatorApiCall,
): Promise<OperatorAnalytics> => {
  const response = await call<ApiEnvelope<OperatorAnalytics>>(
    "/operator/analytics",
  );
  return response.data;
};


export const scheduleOperatorAssignment = async (
  call: OperatorApiCall,
  requestId: string,
  input: { confirmedPickupDate: string; confirmedPickupTime: string; notes?: string },
): Promise<OperatorAssignment> => {
  const response = await call<ApiEnvelope<OperatorAssignment>>(
    `/operator/collection-requests/${encodeURIComponent(requestId)}/schedule`,
    { method: "POST", body: JSON.stringify(input) },
  );
  return response.data;
};

export const calculateOperatorAssignmentFee = async (
  call: OperatorApiCall,
  requestId: string,
): Promise<OperatorAssignment> => {
  const response = await call<ApiEnvelope<OperatorAssignment>>(
    `/operator/collection-requests/${encodeURIComponent(requestId)}/calculate-fee`,
    { method: "POST", body: JSON.stringify({}) },
  );
  return response.data;
};

export const completeOperatorAssignment = async (
  call: OperatorApiCall,
  requestId: string,
): Promise<OperatorAssignment> => {
  const response = await call<ApiEnvelope<OperatorAssignment>>(
    `/operator/collection-requests/${encodeURIComponent(requestId)}/complete`,
    { method: "POST", body: JSON.stringify({}) },
  );
  return response.data;
};
