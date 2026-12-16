"use client";

import { useState } from "react";
import { getApiMessage } from "@/lib/api";
import {
  cancelCustomerRequest,
  type CollectionRequest,
} from "@/lib/customer-api";
import { useCustomerApi } from "@/hooks/use-customer-api";

interface CancelRequestButtonProps {
  requestId: string;
  onCancelled?: (request: CollectionRequest) => void;
}

export default function CancelRequestButton({
  requestId,
  onCancelled,
}: CancelRequestButtonProps) {
  const { call } = useCustomerApi();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleCancel = async () => {
    if (loading) {
      return;
    }

    const confirmed = window.confirm(
      "Cancel this collection request? This cannot be undone.",
    );

    if (!confirmed) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const updated = await cancelCustomerRequest(call, requestId);
      onCancelled?.(updated);
    } catch (caught) {
      setError(getApiMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={handleCancel}
        disabled={loading}
        className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Cancelling..." : "Cancel request"}
      </button>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
