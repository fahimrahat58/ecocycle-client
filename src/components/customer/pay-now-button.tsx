"use client";

import { useState } from "react";
import { getApiMessage } from "@/lib/api";
import { startCustomerCheckout } from "@/lib/customer-api";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useToast } from "@/components/ui/toast";
import { rememberCheckoutRequest } from "@/lib/payment";
import { syncAfterCustomerRequestMutation } from "@/lib/resource-sync";

interface PayNowButtonProps {
  requestId: string;
  label?: string;
}

export default function PayNowButton({
  requestId,
  label = "Pay now",
}: PayNowButtonProps) {
  const { call } = useCustomerApi();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handlePay = async () => {
    if (loading) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const checkout = await startCustomerCheckout(call, requestId);
      const checkoutUrl = new URL(checkout.checkoutUrl);

      if (
        checkoutUrl.protocol !== "https:" ||
        checkoutUrl.hostname !== "checkout.stripe.com"
      ) {
        throw new Error("The server returned an invalid checkout URL.");
      }

      rememberCheckoutRequest(requestId);
      // Checkout creation moves the request/payment into PENDING; mark cached
      // lists stale so they refresh after returning from Stripe.
      syncAfterCustomerRequestMutation();
      window.location.assign(checkoutUrl.toString());
    } catch (caught) {
      const message = getApiMessage(caught);
      setError(message);
      toast.error("Could not start checkout", message);
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={handlePay}
        disabled={loading}
        className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "Opening checkout..." : label}
      </button>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
