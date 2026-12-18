"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/lib/api";
import type { ActiveCategory, Pagination } from "@/lib/customer-api";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/customer/feedback";

type CategoryListResponse = {
  success: boolean;
  message: string;
  data: {
    categories: ActiveCategory[];
    pagination: Pagination;
  };
};

type SortOption = "name-asc" | "name-desc" | "price-asc" | "price-desc";
type LoadStatus = "loading" | "ready" | "error";

const priceFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function getConfiguredPrice(category: ActiveCategory): number | null {
  const price = category.pricePerUnit;
  return typeof price === "number" && Number.isFinite(price) ? price : null;
}

function getSafeImageUrl(value: string | undefined): string | null {
  if (!value) {
    return null;
  }

  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.href
      : null;
  } catch {
    return null;
  }
}

function compareNames(a: ActiveCategory, b: ActiveCategory): number {
  return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
}

export default function WasteCategoriesPage() {
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [categories, setCategories] = useState<ActiveCategory[]>([]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortOption>("name-asc");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadAllCategories() {
      setStatus("loading");

      try {
        const loaded: ActiveCategory[] = [];

        const firstPage = await apiRequest<CategoryListResponse>(
          "/categories/active?page=1&limit=100",
        );

        if (cancelled) {
          return;
        }

        const firstCategories = Array.isArray(firstPage.data?.categories)
          ? firstPage.data.categories
          : [];
        loaded.push(...firstCategories);

        const totalPages = Math.max(
          1,
          Number(firstPage.data?.pagination?.totalPages) || 1,
        );

        for (let page = 2; page <= totalPages; page += 1) {
          const nextPage = await apiRequest<CategoryListResponse>(
            `/categories/active?page=${page}&limit=100`,
          );

          if (cancelled) {
            return;
          }

          const nextCategories = Array.isArray(nextPage.data?.categories)
            ? nextPage.data.categories
            : [];
          loaded.push(...nextCategories);
        }

        if (cancelled) {
          return;
        }

        setCategories(loaded);
        setStatus("ready");
      } catch {
        if (cancelled) {
          return;
        }

        setCategories([]);
        setStatus("error");
      }
    }

    void loadAllCategories();

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const visibleCategories = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();

    const filtered = categories.filter((category) => {
      if (!query) {
        return true;
      }

      const acceptedWaste = Array.isArray(category.acceptedWaste)
        ? category.acceptedWaste
        : [];

      return [category.name, category.description, ...acceptedWaste].some(
        (value) =>
          typeof value === "string" && value.toLocaleLowerCase().includes(query),
      );
    });

    const sorted = [...filtered];

    switch (sort) {
      case "name-desc":
        sorted.sort((a, b) => compareNames(b, a));
        break;
      case "price-asc":
        sorted.sort((a, b) => {
          const aPrice = getConfiguredPrice(a) ?? Number.POSITIVE_INFINITY;
          const bPrice = getConfiguredPrice(b) ?? Number.POSITIVE_INFINITY;
          return aPrice - bPrice || compareNames(a, b);
        });
        break;
      case "price-desc":
        sorted.sort((a, b) => {
          const aPrice = getConfiguredPrice(a) ?? Number.NEGATIVE_INFINITY;
          const bPrice = getConfiguredPrice(b) ?? Number.NEGATIVE_INFINITY;
          return bPrice - aPrice || compareNames(a, b);
        });
        break;
      default:
        sorted.sort(compareNames);
        break;
    }

    return sorted;
  }, [categories, search, sort]);

  return (
    <main className="flex-1 bg-[#f4f8f5]">
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-green-100 bg-white p-8 shadow-sm sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-wide text-green-700">
            Waste categories
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
            Active waste categories
          </h1>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-gray-600">
            These categories are loaded from the active categories API. Search
            and sorting run only on the records returned by that API.
          </p>
        </div>

        <div className="mt-8 grid gap-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <label
              htmlFor="category-search"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Search categories
            </label>
            <input
              id="category-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, description, or accepted waste"
              className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
            />
          </div>

          <div>
            <label
              htmlFor="category-sort"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Sort by
            </label>
            <select
              id="category-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortOption)}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 sm:min-w-56"
            >
              <option value="name-asc">Name (A–Z)</option>
              <option value="name-desc">Name (Z–A)</option>
              <option value="price-asc">Price (low to high)</option>
              <option value="price-desc">Price (high to low)</option>
            </select>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-gray-600" aria-live="polite">
            {status === "ready"
              ? `Showing ${visibleCategories.length} of ${categories.length} active categories`
              : status === "loading"
                ? "Loading active categories..."
                : "No categories loaded"}
          </p>
          <Link
            href="/dashboard/requests/new"
            className="w-fit rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-800"
          >
            Request collection
          </Link>
        </div>

        <div className="mt-6">
          {status === "loading" && (
            <LoadingState label="Loading all active categories..." />
          )}

          {status === "error" && (
            <ErrorState
              message="We couldn't load active categories right now. Please try again later."
              onRetry={() => setReloadToken((value) => value + 1)}
            />
          )}

          {status === "ready" && categories.length === 0 && (
            <EmptyState
              title="No active categories"
              description="The API did not return any active categories. Check back later for updates."
              action={
                <Link
                  href="/services"
                  className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
                >
                  View services
                </Link>
              }
            />
          )}

          {status === "ready" &&
            categories.length > 0 &&
            visibleCategories.length === 0 && (
              <EmptyState
                title="No matching categories"
                description="Try a different search term. Sorting and search use only the loaded categories."
                action={
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
                  >
                    Clear search
                  </button>
                }
              />
            )}

          {status === "ready" && visibleCategories.length > 0 && (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visibleCategories.map((category) => {
                const imageUrl = getSafeImageUrl(category.imageUrl);
                const acceptedWaste = Array.isArray(category.acceptedWaste)
                  ? category.acceptedWaste
                  : [];
                const price = getConfiguredPrice(category);

                return (
                  <li
                    key={category.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
                  >
                    {imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imageUrl}
                        alt={category.name}
                        className="h-44 w-full bg-gray-50 object-cover"
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    )}
                    <div className="flex flex-1 flex-col p-6">
                      <h2 className="text-xl font-bold text-gray-900">
                        {category.name}
                      </h2>
                      {category.description && (
                        <p className="mt-2 text-sm leading-6 text-gray-600">
                          {category.description}
                        </p>
                      )}

                      {acceptedWaste.length > 0 && (
                        <div className="mt-4">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Accepted waste
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {acceptedWaste.map((item) => (
                              <span
                                key={item}
                                className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700"
                              >
                                {item}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {price !== null && (
                        <p className="mt-4 text-sm font-semibold text-green-700">
                          Configured price per unit: {priceFormatter.format(price)}
                        </p>
                      )}
                    </div>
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
