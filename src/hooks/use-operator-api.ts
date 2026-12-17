"use client";

import { useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import {
  ApiRequestError,
  apiRequest,
  type ApiRequestOptions,
} from "@/lib/api";
import type { OperatorApiCall } from "@/lib/operator-api";

export function useOperatorApi() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();

  const isOperator = !isPending && session?.user?.role === "OPERATOR";

  useEffect(() => {
    if (!isPending && !isOperator) {
      router.replace("/login");
    }
  }, [isOperator, isPending, router]);

  const call: OperatorApiCall = useCallback(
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
    isOperator,
    isPending,
    session,
  };
}
