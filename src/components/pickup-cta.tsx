"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuthSession } from "@/hooks/use-auth-session";
import { getPickupDestination, getPickupLoginHref } from "@/lib/auth-redirect";
import { useToast } from "@/components/ui/toast";

/**
 * Shared behavior for every "Request Waste Pickup" action:
 * - unauthenticated -> login flow with a safe next path to the request form
 * - CUSTOMER -> customer Create Request page
 * - OPERATOR / ADMIN -> their own dashboard, with a clear explanation toast
 */
export function usePickupCta() {
  const router = useRouter();
  const toast = useToast();
  const auth = useAuthSession();
  const { session, role } = auth;
  const isPending = auth.status === "loading";

  const goToPickup = () => {
    if (isPending) return;

    if (auth.status !== "authenticated" || !session?.user) {
      router.push(getPickupLoginHref());
      return;
    }

    const destination = getPickupDestination(role);
    if (role !== "CUSTOMER") {
      toast.info(
        "Pickup requests are for customer accounts",
        "Opening your dashboard instead. Customers can schedule pickups from their portal.",
      );
    }
    router.push(destination);
  };

  return { goToPickup, isPending, session, role };
}

interface PickupButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type" | "onClick"> {
  children: ReactNode;
  icon?: ReactNode;
}

export function PickupButton({ children, icon, className = "", disabled, ...rest }: PickupButtonProps) {
  const { goToPickup, isPending } = usePickupCta();

  return (
    <button
      type="button"
      onClick={goToPickup}
      disabled={disabled || isPending}
      aria-busy={isPending || undefined}
      className={className}
      {...rest}
    >
      {children}
      {icon}
    </button>
  );
}
