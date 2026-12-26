"use client";

import { useState } from "react";
import { getApiMessage } from "@/lib/api";
import {
  cancelCustomerRequest,
  type CollectionRequest,
} from "@/lib/customer-api";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { refreshCustomerResourcesByPrefix } from "@/hooks/use-customer-resource";

interface CancelRequestButtonProps {
  requestId: string;
  onCancelled?: (request: CollectionRequest) => void;
}

export default function CancelRequestButton({
  requestId,
  onCancelled,
}: CancelRequestButtonProps) {
  const { call } = useCustomerApi();
  const toast = useToast();
  const confirm = useConfirm();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleCancel = async () => {
    if (loading) {
      return;
    }

    const confirmed = await confirm({
      title: "Cancel this request?",
      description:
        "This collection request will be cancelled and cannot be undone. If collection has already started, contact EcoCycle support instead.",
      confirmLabel: "Cancel request",
      cancelLabel: "Keep request",
      tone: "danger",
    });

    if (!confirmed) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const updated = await cancelCustomerRequest(call, requestId);
      refreshCustomerResourcesByPrefix("customer-requests:");
      refreshCustomerResourcesByPrefix("customer-request:");
      refreshCustomerResourcesByPrefix("customer-recent:");
      refreshCustomerResourcesByPrefix("customer-analytics:");
      refreshCustomerResourcesByPrefix("admin-requests:");
      refreshCustomerResourcesByPrefix("admin-analytics:");
      toast.success("Request cancelled", "This collection request has been cancelled.");
      onCancelled?.(updated);
    } catch (caught) {
      const message = getApiMessage(caught);
      setError(message);
      toast.error("Could not cancel request", message);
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
