import type { ApiRequestOptions } from "./api";
import type { Pagination } from "./customer-api";

export type RecyclingCenterApiCall = <T>(
  endpoint: string,
  options?: ApiRequestOptions,
) => Promise<T>;

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ActiveRecyclingCenter {
  id: string;
  name: string;
  address?: string;
  description?: string;
  isActive: boolean;
}

interface RecyclingCenterListData {
  recyclingCenters: ActiveRecyclingCenter[];
  pagination: Pagination;
}

// Returns every active recycling center, following backend pagination so the
// optional selector always reflects the admin-configured active list.
export const listActiveRecyclingCenters = async (
  call: RecyclingCenterApiCall,
): Promise<ActiveRecyclingCenter[]> => {
  const centers: ActiveRecyclingCenter[] = [];
  const seen = new Set<string>();
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages && page <= 1000) {
    const response = await call<ApiEnvelope<RecyclingCenterListData>>(
      `/recycling-centers/active?page=${page}&limit=100`,
    );
    const data = response.data;
    for (const center of data?.recyclingCenters ?? []) {
      if (seen.has(center.id)) continue;
      seen.add(center.id);
      centers.push(center);
    }
    totalPages = data?.pagination?.totalPages ?? 1;
    if (!data?.pagination?.hasNext && page >= totalPages) break;
    page += 1;
  }

  return centers;
};
