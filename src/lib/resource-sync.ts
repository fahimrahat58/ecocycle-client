"use client";

import { refreshCustomerResourcesByPrefix } from "@/hooks/use-customer-resource";

export function syncAfterCustomerRequestMutation(requestId?: string) {
  refreshCustomerResourcesByPrefix("customer-requests:");
  refreshCustomerResourcesByPrefix("customer-request:");
  refreshCustomerResourcesByPrefix("customer-recent:");
  refreshCustomerResourcesByPrefix("customer-analytics:");
  refreshCustomerResourcesByPrefix("customer-payments:");
  refreshCustomerResourcesByPrefix("admin-requests:");
  refreshCustomerResourcesByPrefix("admin-analytics:");
  refreshCustomerResourcesByPrefix("admin-payments:");
  refreshCustomerResourcesByPrefix("operator-requests:");
  refreshCustomerResourcesByPrefix("operator-request:");
  refreshCustomerResourcesByPrefix("operator-analytics:");
  void requestId;
}

export function syncAfterOperatorRequestMutation(requestId?: string) {
  refreshCustomerResourcesByPrefix("operator-requests:");
  refreshCustomerResourcesByPrefix("operator-request:");
  refreshCustomerResourcesByPrefix("operator-analytics:");
  refreshCustomerResourcesByPrefix("customer-requests:");
  refreshCustomerResourcesByPrefix("customer-request:");
  refreshCustomerResourcesByPrefix("customer-recent:");
  refreshCustomerResourcesByPrefix("customer-analytics:");
  refreshCustomerResourcesByPrefix("customer-recycling-results:");
  refreshCustomerResourcesByPrefix("customer-payments:");
  refreshCustomerResourcesByPrefix("admin-requests:");
  refreshCustomerResourcesByPrefix("admin-analytics:");
  refreshCustomerResourcesByPrefix("admin-payments:");
  refreshCustomerResourcesByPrefix("admin-customers:");
  void requestId;
}

export function syncAfterAdminRequestMutation(requestId?: string) {
  refreshCustomerResourcesByPrefix("admin-requests:");
  refreshCustomerResourcesByPrefix("admin-analytics:");
  refreshCustomerResourcesByPrefix("admin-payments:");
  refreshCustomerResourcesByPrefix("admin-customers:");
  refreshCustomerResourcesByPrefix("operator-requests:");
  refreshCustomerResourcesByPrefix("operator-request:");
  refreshCustomerResourcesByPrefix("operator-analytics:");
  refreshCustomerResourcesByPrefix("customer-requests:");
  refreshCustomerResourcesByPrefix("customer-request:");
  refreshCustomerResourcesByPrefix("customer-recent:");
  refreshCustomerResourcesByPrefix("customer-analytics:");
  refreshCustomerResourcesByPrefix("customer-payments:");
  refreshCustomerResourcesByPrefix("customer-recycling-results:");
  void requestId;
}

export function syncAfterAdminMasterDataMutation(kind: "category" | "service-area" | "operator" | "recycling-center") {
  if (kind === "category") {
    refreshCustomerResourcesByPrefix("admin-categories:");
    refreshCustomerResourcesByPrefix("admin-category:");
    refreshCustomerResourcesByPrefix("active-categories");
    refreshCustomerResourcesByPrefix("admin-analytics:");
  }
  if (kind === "service-area") {
    refreshCustomerResourcesByPrefix("admin-service-areas:");
    refreshCustomerResourcesByPrefix("active-service-areas");
    refreshCustomerResourcesByPrefix("admin-analytics:");
  }
  if (kind === "operator") {
    refreshCustomerResourcesByPrefix("admin-operators:");
    refreshCustomerResourcesByPrefix("admin-analytics:");
  }
  if (kind === "recycling-center") {
    refreshCustomerResourcesByPrefix("admin-recycling-centers:");
  }
}
