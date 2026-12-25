import type { ApiRequestOptions } from "./api";
import type { ApiEnvelope } from "./customer-api";

export type ProfileRole = "CUSTOMER" | "ADMIN" | "OPERATOR";

export type ProfileApiCall = <T>(
  endpoint: string,
  options?: ApiRequestOptions,
) => Promise<T>;

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: ProfileRole;
  phoneNumber?: string | null;
  image?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateProfilePayload {
  name?: string;
  phoneNumber?: string;
  image?: string | null;
}

export type UpdateAdminProfilePayload = Omit<UpdateProfilePayload, "phoneNumber">;

// Each role's profile is served from its own role-guarded route; the backend
// resolves the user exclusively from the verified JWT (never a client id).
const PROFILE_ENDPOINTS: Record<ProfileRole, string> = {
  CUSTOMER: "/customer/profile",
  ADMIN: "/admin/profile",
  OPERATOR: "/operator/profile",
};

export const getProfile = async (
  call: ProfileApiCall,
  role: ProfileRole,
): Promise<UserProfile> => {
  const response = await call<ApiEnvelope<UserProfile>>(PROFILE_ENDPOINTS[role]);
  return response.data;
};

export const updateProfile = async (
  call: ProfileApiCall,
  role: ProfileRole,
  payload: UpdateProfilePayload,
): Promise<UserProfile> => {
  const response = await call<ApiEnvelope<UserProfile>>(PROFILE_ENDPOINTS[role], {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  return response.data;
};

export const getAdminProfile = (call: ProfileApiCall): Promise<UserProfile> =>
  getProfile(call, "ADMIN");

export const updateAdminProfile = (
  call: ProfileApiCall,
  payload: UpdateAdminProfilePayload,
): Promise<UserProfile> => updateProfile(call, "ADMIN", payload);

export const getOperatorProfile = (call: ProfileApiCall): Promise<UserProfile> =>
  getProfile(call, "OPERATOR");

export const updateOperatorProfile = (
  call: ProfileApiCall,
  payload: UpdateProfilePayload,
): Promise<UserProfile> => updateProfile(call, "OPERATOR", payload);
