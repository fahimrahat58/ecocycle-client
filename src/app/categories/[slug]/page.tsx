"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiRequest, getApiMessage, type ApiRequestOptions } from "@/lib/api";
import {
  listActiveCategories,
  type ActiveCategory,
  type CustomerApiCall,
} from "@/lib/customer-api";
import { formatPricePerUnit } from "@/lib/media";
import { ErrorState } from "@/components/customer/feedback";
import { Icons } from "@/components/ui/icons";
import { CategoryDetailSkeleton } from "@/components/ui/skeletons";
import { SafeImage } from "@/components/ui/safe-image";
import { PickupButton } from "@/components/pickup-cta";

const publicCall: CustomerApiCall = <T,>(endpoint: string, options?: ApiRequestOptions) =>
  apiRequest<T>(endpoint, options);

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type DetailState =
  | { status: "loading" }
  | { status: "ready"; category: ActiveCategory }
  | { status: "not-found" }
  | { status: "error"; message: string };

function normalizeSlug(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value ?? "";
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    // Keep the raw value; validation below rejects malformed slugs.
  }
  return decoded.trim().toLowerCase();
}

function Breadcrumbs({ current }: { current?: string }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
        <li><Link href="/" className="hover:text-[var(--primary)] hover:underline">Home</Link></li>
        <li aria-hidden="true" className="text-[var(--border-strong)]">/</li>
        <li><Link href="/waste-categories" className="hover:text-[var(--primary)] hover:underline">Categories</Link></li>
        <li aria-hidden="true" className="text-[var(--border-strong)]">/</li>
        <li aria-current="page" className="max-w-[16rem] truncate font-medium text-[var(--foreground)] sm:max-w-md">
          {current ?? "Category details"}
        </li>
      </ol>
    </nav>
  );
}

export default function CategoryDetailPage(): ReactNode {
  const params = useParams<{ slug: string | string[] }>();
  const slug = normalizeSlug(params?.slug);
  const validSlug = slug.length >= 2 && slug.length <= 120 && SLUG_PATTERN.test(slug);
  const [state, setState] = useState<DetailState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!validSlug) {
        setState({ status: "not-found" });
        return;
      }

      setState({ status: "loading" });
      try {
        const categories = await listActiveCategories(publicCall);
        if (cancelled) return;
        const match = categories.find((category) => category.slug.toLowerCase() === slug);
        if (match && match.isActive) {
          setState({ status: "ready", category: match });
        } else {
          // Inactive and missing categories share the same public not-found state
          // so the page never reveals whether an inactive category exists.
          setState({ status: "not-found" });
        }
      } catch (caught) {
        if (!cancelled) setState({ status: "error", message: getApiMessage(caught, "Unable to load this category.") });
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadToken, slug, validSlug]);

  if (state.status === "loading") {
    return (
      <main className="flex-1 bg-[var(--background)]">
        <CategoryDetailSkeleton label="Loading category details" />
      </main>
    );
  }

  if (state.status === "error") {
    return (
      <main className="flex-1 bg-[var(--background)]">
        <div className="eco-container py-10 sm:py-14">
          <Breadcrumbs current="Category details" />
          <div className="mt-8">
            <ErrorState message={state.message} onRetry={() => setReloadToken((value) => value + 1)} />
          </div>
          <Link href="/waste-categories" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--primary)] hover:underline">
            Back to all categories
          </Link>
        </div>
      </main>
    );
  }

  if (state.status === "not-found") {
    return (
      <main className="flex-1 bg-[var(--background)]">
        <div className="eco-container py-10 sm:py-14">
          <Breadcrumbs current="Category not found" />
          <div className="eco-card mx-auto mt-10 max-w-xl p-8 text-center sm:p-10">
            <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
              <Icons.recycle size={26} />
            </span>
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Category unavailable</p>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)]">We couldn&apos;t find that category</h1>
            <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
              This waste category doesn&apos;t exist or is no longer active. Browse the currently active categories to see what EcoCycle collects.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/waste-categories" className="rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">
                Browse active categories
              </Link>
              <Link href="/" className="rounded-xl border border-[var(--border)] bg-white px-5 py-3 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">
                Back to home
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const { category } = state;
  const price = formatPricePerUnit(category.pricePerUnit);
  const acceptedWaste = Array.isArray(category.acceptedWaste)
    ? category.acceptedWaste.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];

  return (
    <main className="flex-1 bg-[var(--background)]">
      <section className="border-b border-[var(--border)] bg-[linear-gradient(135deg,#f3f9f6_0%,#ffffff_50%,#eef7f2_100%)]">
        <div className="eco-container py-8 sm:py-10">
          <Breadcrumbs current={category.name} />
        </div>
      </section>

      <section className="py-10 sm:py-14">
        <div className="eco-container">
          <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
            <div className="relative overflow-hidden rounded-[1.5rem] border border-[var(--border)] bg-white p-3 shadow-[var(--shadow-md)]">
              <div className="relative h-[280px] overflow-hidden rounded-[1.1rem] bg-[#edf5f1] sm:h-[380px] lg:h-[460px]">
                <SafeImage
                  src={category.imageUrl}
                  alt={`${category.name} waste category`}
                  loading="eager"
                  className="h-full w-full object-cover"
                  fallback={
                    <div className="flex h-full flex-col items-center justify-center gap-3 text-[var(--primary)]/55">
                      <Icons.recycle size={52} />
                      <span className="text-sm font-medium">Category image unavailable</span>
                    </div>
                  }
                />
                <span className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-[var(--primary)] shadow-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)]" /> Active collection service
                </span>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-full bg-[var(--primary-soft)] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[var(--primary)]">
                  Waste category
                </span>
                <span className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-semibold text-[var(--muted)] ring-1 ring-inset ring-[var(--border)]">
                  Slug: <span className="ml-1 font-mono">{category.slug}</span>
                </span>
              </div>

              <h1 className="mt-4 text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl lg:text-5xl">
                {category.name}
              </h1>
              <p className="mt-5 text-base leading-8 text-[var(--muted)]">
                {category.description || "Accepted recyclable materials handled through the EcoCycle collection workflow."}
              </p>

              <dl className="mt-7 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-sm">
                  <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                    <Icons.wallet size={16} /> Price per unit
                  </dt>
                  <dd className="mt-2 text-2xl font-bold text-[var(--foreground)]">
                    {price !== null ? `${price} / unit` : "Price not set"}
                  </dd>
                  <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                    {price !== null
                      ? "Used to calculate the final fee from actual collected weight."
                      : "EcoCycle confirms pricing before payment after collection."}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-white p-5 shadow-sm">
                  <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                    <Icons.recycle size={16} /> Accepted items
                  </dt>
                  <dd className="mt-2 text-2xl font-bold text-[var(--foreground)]">
                    {acceptedWaste.length > 0 ? `${acceptedWaste.length} item${acceptedWaste.length === 1 ? "" : "s"}` : "See request form"}
                  </dd>
                  <p className="mt-1 text-xs leading-5 text-[var(--muted)]">Listed below so you can sort your materials before pickup.</p>
                </div>
              </dl>

              <div className="mt-6 rounded-2xl border border-[var(--border)] bg-white p-5 shadow-sm sm:p-6">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Accepted waste items</h2>
                <p className="mt-1 text-sm leading-6 text-[var(--muted)]">Please keep these materials separate from items EcoCycle does not accept.</p>
                {acceptedWaste.length > 0 ? (
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {acceptedWaste.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 rounded-xl bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-gray-700">
                        <span className="mt-0.5 shrink-0 text-[var(--primary)]"><Icons.checkCircle size={16} /></span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] p-4 text-sm text-[var(--muted)]">
                    Accepted items for this category are shown while creating a pickup request.
                  </p>
                )}
              </div>

              <div className="mt-6 rounded-2xl border border-[var(--border)] bg-[#f6fbf8] p-5 sm:p-6">
                <h2 className="text-lg font-semibold text-[var(--foreground)]">Collection information</h2>
                <ul className="mt-4 space-y-3 text-sm leading-6 text-[var(--muted)]">
                  {[
                    "Available for new pickup requests while this category stays active and you are inside an active service area.",
                    price !== null
                      ? `The final fee is based on actual collected weight multiplied by the ${price} per-unit rate, confirmed by staff after collection.`
                      : "The final fee is confirmed by staff after collection using the category pricing in effect at that time.",
                    "Choose quantity, unit, service area, and your preferred pickup date and time in the request form.",
                    "Track review, assignment, scheduling, collection, payment, and recycling results from your dashboard.",
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <span className="mt-1 shrink-0 text-[var(--primary)]"><Icons.checkCircle size={15} /></span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <PickupButton
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[var(--primary-hover)] disabled:cursor-wait disabled:opacity-80"
                  icon={<Icons.arrowRight size={16} />}
                >
                  Request Waste Pickup
                </PickupButton>
                <Link href="/services" className="inline-flex items-center justify-center rounded-xl border border-[var(--border-strong)] bg-white px-6 py-3.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">
                  View all services
                </Link>
              </div>
              <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
                Pickup requests require a customer account. Operators and administrators are taken to their own dashboard.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
