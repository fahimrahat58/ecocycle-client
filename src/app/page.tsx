"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import type { ActiveCategory, Pagination } from "@/lib/customer-api";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/customer/feedback";

type ActiveCategoriesResponse = {
  success: boolean;
  message: string;
  data: {
    categories: ActiveCategory[];
    pagination: Pagination;
  };
};

type PreviewStatus = "loading" | "ready" | "error";

const priceFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const WORKFLOW_STEPS = [
  "Submit a request with categories, quantities, location, and pickup time",
  "An administrator reviews the request and assigns an operator",
  "The operator records collection and collected weight",
  "An administrator records processing results and calculates the fee",
  "Payment is offered through Stripe test-mode checkout where configured",
] as const;

export default function Home() {
  const [status, setStatus] = useState<PreviewStatus>("loading");
  const [categories, setCategories] = useState<ActiveCategory[]>([]);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadPreview() {
      setStatus("loading");

      try {
        const payload = await apiRequest<ActiveCategoriesResponse>(
          "/categories/active?page=1&limit=6",
        );

        if (cancelled) {
          return;
        }

        setCategories(
          Array.isArray(payload.data?.categories) ? payload.data.categories : [],
        );
        setStatus("ready");
      } catch {
        if (cancelled) {
          return;
        }

        setCategories([]);
        setStatus("error");
      }
    }

    void loadPreview();

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  return (
    <main className="flex-1 bg-[#f4f8f5]">
      <section className="overflow-hidden border-b border-green-100 bg-gradient-to-br from-green-50 via-white to-emerald-50">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center lg:px-8 lg:py-24">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-green-700">
              Recycling collection platform
            </p>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl lg:text-6xl">
              Request collection. Track the workflow. Review the result.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-gray-600">
              EcoCycle lets customers submit recycling collection requests with
              categories, quantities, location, and pickup time. Administrators
              review and assign operators, operators record collection, and
              administrators record processing results and fees.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                href="/dashboard/requests/new"
                className="rounded-lg bg-green-700 px-5 py-3 text-center font-semibold text-white transition hover:bg-green-800"
              >
                Start a collection request
              </Link>
              <Link
                href="/waste-categories"
                className="rounded-lg border border-green-200 bg-white px-5 py-3 text-center font-semibold text-green-700 transition hover:bg-green-50"
              >
                Browse waste categories
              </Link>
              <Link
                href="/services"
                className="rounded-lg px-5 py-3 text-center font-semibold text-gray-700 underline decoration-green-300 underline-offset-4 transition hover:text-green-700"
              >
                See implemented services
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-xl font-bold text-gray-900">
              How a request moves through EcoCycle
            </h2>
            <ol className="mt-5 space-y-4">
              {WORKFLOW_STEPS.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-green-100 text-xs font-bold text-green-700">
                    {index + 1}
                  </span>
                  <span className="text-sm leading-6 text-gray-600">{step}</span>
                </li>
              ))}
            </ol>
            <p className="mt-6 border-t border-gray-100 pt-4 text-sm text-gray-500">
              Payment availability depends on Stripe test-mode configuration.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-green-700">
              Active categories
            </p>
            <h2 className="mt-2 text-3xl font-bold text-gray-900">
              Categories available to request
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-gray-600">
              This preview is loaded from the active categories API. If the
              backend is unavailable, no placeholder categories are shown.
            </p>
          </div>
          <Link
            href="/waste-categories"
            className="shrink-0 rounded-lg border border-green-200 bg-white px-4 py-2 text-sm font-semibold text-green-700 transition hover:bg-green-50"
          >
            View all categories
          </Link>
        </div>

        <div className="mt-8">
          {status === "loading" && (
            <LoadingState label="Loading active categories..." />
          )}

          {status === "error" && (
            <ErrorState
              message="Category preview is unavailable right now. Please try again later."
              onRetry={() => setReloadToken((value) => value + 1)}
            />
          )}

          {status === "ready" && categories.length === 0 && (
            <EmptyState
              title="No active categories yet"
              description="No active categories were returned by the API. Check the full category page later for updates."
              action={
                <Link
                  href="/waste-categories"
                  className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
                >
                  Open waste categories
                </Link>
              }
            />
          )}

          {status === "ready" && categories.length > 0 && (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((category) => {
                const price =
                  typeof category.pricePerUnit === "number" &&
                  Number.isFinite(category.pricePerUnit)
                    ? category.pricePerUnit
                    : null;
                const acceptedWaste = Array.isArray(category.acceptedWaste)
                  ? category.acceptedWaste
                  : [];

                return (
                  <li
                    key={category.id}
                    className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
                  >
                    <h3 className="text-lg font-bold text-gray-900">
                      {category.name}
                    </h3>
                    {category.description && (
                      <p className="mt-2 line-clamp-3 text-sm leading-6 text-gray-600">
                        {category.description}
                      </p>
                    )}
                    {acceptedWaste.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {acceptedWaste.slice(0, 6).map((item) => (
                          <span
                            key={item}
                            className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    )}
                    {price !== null && (
                      <p className="mt-4 text-sm font-semibold text-green-700">
                        Configured price per unit: {priceFormatter.format(price)}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
