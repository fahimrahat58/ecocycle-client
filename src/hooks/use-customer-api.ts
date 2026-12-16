"use client";

import { useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import {
  ApiRequestError,
  apiRequest,
  type ApiRequestOptions,
} from "@/lib/api";
import type { CustomerApiCall } from "@/lib/customer-api";

export function useCustomerApi() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  const isCustomer = !isPending && session?.user?.role === "CUSTOMER";

  useEffect(() => {
    if (!isPending && !isCustomer) {
      router.replace("/login");
    }
  }, [isCustomer, isPending, router]);

  const call: CustomerApiCall = useCallback(
    async <T,>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> => {
      const tokenResult = await authClient.token();

      if (tokenResult.error || !tokenResult.data?.token) {
        router.replace("/login");
        throw new ApiRequestError(
          401,
          "Your session has expired. Please log in again.",
        );
      }

      try {
        return await apiRequest<T>(endpoint, {
          ...options,
          token: tokenResult.data.token,
        });
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 401) {
          await authClient.signOut().catch(() => undefined);
          router.replace("/login");
        }

        throw error;
      }
    },
    [router],
  );

  return {
    call,
    isCustomer,
    isPending,
    session,
  };
}
