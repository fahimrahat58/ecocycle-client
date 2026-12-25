"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiRequest, getApiMessage, type ApiRequestOptions } from "@/lib/api";
import { listActiveCategories, type ActiveCategory, type CustomerApiCall } from "@/lib/customer-api";
import { formatPricePerUnit } from "@/lib/media";
import { EmptyState, ErrorState } from "@/components/customer/feedback";
import { Icons } from "@/components/ui/icons";
import { CategoryGridSkeleton } from "@/components/ui/skeletons";
import { SafeImage } from "@/components/ui/safe-image";
import { PickupButton } from "@/components/pickup-cta";
import { Reveal } from "@/components/motion/reveal";

const publicCall: CustomerApiCall = <T,>(endpoint: string, options?: ApiRequestOptions) =>
  apiRequest<T>(endpoint, options);

type ServicesState =
  | { status: "loading" }
  | { status: "ready"; categories: ActiveCategory[] }
  | { status: "error"; message: string };

export function CollectionServices() {
  const [state, setState] = useState<ServicesState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setState({ status: "loading" });
      try {
        const categories = await listActiveCategories(publicCall);
        if (!cancelled) {
          setState({
            status: "ready",
            categories: categories.filter((category) => category.isActive),
          });
        }
      } catch (caught) {
        if (!cancelled) {
          setState({ status: "error", message: getApiMessage(caught, "Unable to load collection services.") });
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  return (
    <section id="collection-services" className="scroll-mt-24 border-y border-[var(--border)] bg-white py-16 sm:py-20">
      <div className="eco-container">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Available collection services</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">What we can collect for you</h2>
            <p className="mt-3 text-base leading-7 text-[var(--muted)]">
              Every active waste category configured by EcoCycle administrators is an available collection service. Pickup availability also depends on active service areas.
            </p>
          </div>
          <Link href="/waste-categories" className="inline-flex items-center gap-2 self-start rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">
            View all categories <Icons.arrowRight size={15} />
          </Link>
        </div>

        <div className="mt-10">
          {state.status === "loading" && (
            <CategoryGridSkeleton count={6} columns="md:grid-cols-2 xl:grid-cols-3" label="Loading collection services" />
          )}

          {state.status === "error" && (
            <ErrorState message={state.message} onRetry={() => setReloadToken((value) => value + 1)} />
          )}

          {state.status === "ready" && state.categories.length === 0 && (
            <EmptyState
              title="No collection services are active right now"
              description="Active waste categories will appear here as soon as an administrator enables them."
              action={
                <Link href="/waste-categories" className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">
                  Browse categories
                </Link>
              }
            />
          )}

          {state.status === "ready" && state.categories.length > 0 && (
            <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
              {state.categories.map((category, index) => {
                const price = formatPricePerUnit(category.pricePerUnit);
                const detailHref = `/categories/${encodeURIComponent(category.slug)}`;
                const acceptedWaste = Array.isArray(category.acceptedWaste) ? category.acceptedWaste.filter(Boolean) : [];
                return (
                  <Reveal key={category.id} className="eco-card group flex flex-col overflow-hidden" delay={Math.min(index, 6) * 0.04}>
                    <div className="relative h-48 overflow-hidden bg-[#edf5f1]">
                      <SafeImage
                        src={category.imageUrl}
                        alt={`${category.name} collection service`}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                        fallback={<div className="flex h-full items-center justify-center text-[var(--primary)]/50"><Icons.recycle size={42} /></div>}
                      />
                      {price !== null && (
                        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[var(--primary)] shadow-sm">
                          {price} / unit
                        </span>
                      )}
                      <span className="absolute right-4 top-4 inline-flex rounded-full bg-[#123c2d]/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-white shadow-sm">
                        Active service
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <h3 className="text-xl font-semibold text-[var(--foreground)]">
                        <Link href={detailHref} className="hover:text-[var(--primary)]">{category.name}</Link>
                      </h3>
                      <p className="mt-2 line-clamp-3 text-sm leading-6 text-[var(--muted)]">
                        {category.description || "Accepted recyclable materials handled through the EcoCycle collection workflow."}
                      </p>

                      <div className="mt-5 flex-1">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Accepted waste</p>
                        {acceptedWaste.length > 0 ? (
                          <ul className="mt-2.5 space-y-2">
                            {acceptedWaste.slice(0, 4).map((item) => (
                              <li key={item} className="flex items-start gap-2.5 text-sm text-gray-700">
                                <span className="mt-0.5 text-[var(--primary)]"><Icons.checkCircle size={16} /></span>
                                <span>{item}</span>
                              </li>
                            ))}
                            {acceptedWaste.length > 4 && (
                              <li className="pl-7 text-xs font-medium text-[var(--muted)]">+{acceptedWaste.length - 4} more accepted items</li>
                            )}
                          </ul>
                        ) : (
                          <p className="mt-2 text-sm text-[var(--muted)]">See the category details for accepted items.</p>
                        )}
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-5">
                        <PickupButton className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-wait disabled:opacity-80">
                          Request pickup
                        </PickupButton>
                        <Link href={detailHref} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary)] hover:underline">
                          Learn more <Icons.arrowRight size={14} />
                        </Link>
                      </div>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
