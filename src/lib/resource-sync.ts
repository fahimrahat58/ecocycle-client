"use client";

import { refreshCustomerResources } from "@/hooks/use-customer-resource";

/**
 * Central mutation → cache invalidation map.
 *
 * Every mutation marks the affected resource prefixes stale. Mounted resources
 * revalidate in the background (keeping their current data visible); unmounted
 * resources stay cached and revalidate on their next mount. This keeps the
 * three role dashboards synchronized without manual browser refreshes and
 * without firing requests for pages the user is not currently viewing.
 */

const NOTIFICATION_PREFIXES = [
  "customer-notifications:",
  "operator-notifications:",
  "admin-notifications:",
] as const;

/**
 * Request/payment mutations can change request lists/details, payment
 * histories, recycling results, dashboard analytics, notifications and the
 * admin customer/operator summaries.
 */
const REQUEST_DATA_PREFIXES = [
  "customer-requests:",
  "customer-request:",
  "customer-recent:",
  "customer-analytics:",
  "customer-payments:",
  "customer-recycling-results:",
  "customer-uploads:",
  "customer-upload-requests:",
  "operator-requests:",
  "operator-request:",
  "operator-recycling:",
  "operator-analytics:",
  "admin-requests:",
  "admin-analytics:",
  "admin-payments:",
  "admin-customers:",
  "admin-operators:",
  ...NOTIFICATION_PREFIXES,
] as const;

const MASTER_DATA_PREFIXES: Record<
  "category" | "service-area" | "operator" | "recycling-center",
  readonly string[]
> = {
  category: [
    "admin-categories:",
    "admin-category:",
    "active-categories",
    "admin-analytics:",
    "admin-requests:",
    "customer-requests:",
    "customer-request:",
    "customer-recent:",
    "customer-analytics:",
    "customer-recycling-results:",
    "operator-requests:",
    "operator-request:",
    "operator-recycling:",
    "operator-analytics:",
  ],
  "service-area": [
    "admin-service-areas:",
    "active-service-areas",
    "admin-analytics:",
    "admin-requests:",
    "customer-requests:",
    "customer-request:",
    "customer-recent:",
    "customer-analytics:",
    "operator-requests:",
    "operator-request:",
    "operator-recycling:",
    "operator-analytics:",
  ],
  operator: [
    "admin-operators:",
    "admin-analytics:",
    "admin-requests:",
    "admin-payments:",
    "admin-customers:",
    "customer-requests:",
    "customer-request:",
    "customer-recent:",
    "customer-analytics:",
    "customer-recycling-results:",
    "operator-requests:",
    "operator-request:",
    "operator-recycling:",
    "operator-analytics:",
  ],
  "recycling-center": [
    "admin-recycling-centers:",
    "admin-requests:",
    "admin-analytics:",
    "customer-requests:",
    "customer-request:",
    "customer-recycling-results:",
    "operator-requests:",
    "operator-request:",
    "operator-recycling:",
  ],
};

const PROFILE_PREFIXES = [
  "profile:",
  "admin-customers:",
  "admin-operators:",
  "admin-requests:",
  "admin-analytics:",
  "customer-requests:",
  "customer-request:",
  "customer-recent:",
  "customer-analytics:",
  "operator-requests:",
  "operator-request:",
  "operator-recycling:",
  "operator-analytics:",
] as const;

export function syncAfterCustomerRequestMutation() {
  refreshCustomerResources([...REQUEST_DATA_PREFIXES]);
}

export function syncAfterOperatorRequestMutation() {
  refreshCustomerResources([...REQUEST_DATA_PREFIXES]);
}

export function syncAfterAdminRequestMutation() {
  refreshCustomerResources([...REQUEST_DATA_PREFIXES]);
}

export function syncAfterAdminMasterDataMutation(
  kind: "category" | "service-area" | "operator" | "recycling-center",
) {
  refreshCustomerResources([...MASTER_DATA_PREFIXES[kind]]);
}

export function syncAfterProfileMutation() {
  refreshCustomerResources([...PROFILE_PREFIXES]);
}
