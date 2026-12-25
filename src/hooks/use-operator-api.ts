"use client";

import { useCallback, useEffect, useRef } from "react";
import { ApiRequestError, type ApiRequestOptions } from "@/lib/api";
import { authenticatedApiRequest } from "@/lib/auth-runtime";
import type { OperatorApiCall } from "@/lib/operator-api";
import { useRoleGuard } from "./use-auth-session";

export function useOperatorApi() {
  const auth = useRoleGuard("OPERATOR");
  const statusRef = useRef(auth.status);

  useEffect(() => {
    statusRef.current = auth.status;
  }, [auth.status]);

  const call: OperatorApiCall = useCallback(
    async <T,>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> => {
      if (statusRef.current === "loading") {
        throw new ApiRequestError(
          503,
          "Your session is still loading. Please try again.",
          undefined,
          "AUTH_LOADING",
        );
      }

      if (statusRef.current !== "authenticated") {
        throw new ApiRequestError(
          401,
          "Please sign in to continue.",
          undefined,
          "AUTH_REQUIRED",
        );
      }

      return authenticatedApiRequest<T>(endpoint, options);
    },
    [],
  );

  return {
    call,
    isOperator: auth.status === "authenticated" && auth.role === "OPERATOR",
    isPending: auth.status === "loading",
    session: auth.session,
  };
}
