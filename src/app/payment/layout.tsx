import { Suspense } from "react";
import PaymentContent from "./payment-content";

export default function PaymentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div>Loading payment status...</div>}>
      <PaymentContent>{children}</PaymentContent>
    </Suspense>
  );
}
