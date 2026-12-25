"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { apiRequest } from "@/lib/api";
import type { ActiveCategory, CategoryListData, ApiEnvelope } from "@/lib/customer-api";
import { formatPricePerUnit } from "@/lib/media";
import { EmptyState, ErrorState } from "@/components/customer/feedback";
import { Icons } from "@/components/ui/icons";
import { CategoryGridSkeleton } from "@/components/ui/skeletons";
import { SafeImage } from "@/components/ui/safe-image";
import { PickupButton } from "@/components/pickup-cta";
import { Reveal } from "@/components/motion/reveal";

const PAGE_SIZE = 12;

type LoadState = { status: "loading" | "ready" | "error"; data: ActiveCategory[]; error: string };
const initial: LoadState = { status: "loading", data: [], error: "" };

export default function WasteCategoriesPage(): ReactNode {
  const [state, setState] = useState<LoadState>(initial);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const first = await apiRequest<ApiEnvelope<CategoryListData>>("/categories/active?page=1&limit=100");
        const cats = [...(first.data?.categories ?? [])];
        const totalPages = first.data?.pagination?.totalPages ?? 1;
        for (let p = 2; p <= totalPages; p++) {
          const next = await apiRequest<ApiEnvelope<CategoryListData>>(`/categories/active?page=${p}&limit=100`);
          cats.push(...(next.data?.categories ?? []));
        }
        if (!cancelled) {
          setState({ status: "ready", data: cats, error: "" });
          const slug = new URLSearchParams(window.location.search).get("category");
          const match = slug ? cats.find((c) => c.slug === slug) : null;
          if (match) {
            setSearchInput(match.name);
            setSearch(match.name);
            setPage(1);
          }
        }
      } catch (e) {
        if (!cancelled) setState({ status: "error", data: [], error: e instanceof Error ? e.message : "Unable to load categories." });
      }
    };
    void run();
    return () => { cancelled = true; };
  }, [reload]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.data;
    return state.data.filter((c) => c.name.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q) || c.acceptedWaste?.some((w) => w.toLowerCase().includes(q)));
  }, [state.data, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const categories = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const onSearch = () => { setPage(1); setSearch(searchInput.trim()); };
  const onClear = () => { setSearchInput(""); setSearch(""); setPage(1); };
  const doRetry = () => { setState(initial); setReload((v) => v + 1); };

  return (
    <main className="flex-1 bg-[var(--background)]">
      <section className="border-b border-[var(--border)] bg-[linear-gradient(135deg,#f3f9f6_0%,#ffffff_55%,#eef7f2_100%)]">
        <div className="eco-container py-14 lg:py-18">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Waste categories</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">Find the right category for your recyclables.</h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-[var(--muted)]">
            Browse active waste categories configured by EcoCycle. Pricing shown is the rate per unit used when calculating collection fees.
          </p>

          <form className="mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); onSearch(); }}>
            <label htmlFor="category-search" className="sr-only">Search categories</label>
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"><Icons.search size={18} /></span>
              <input id="category-search" type="text" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by category name..."
                className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-11 pr-4 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" />
            </div>
            <button type="submit" className="rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Search</button>
            {search && <button type="button" onClick={onClear} className="rounded-xl border border-[var(--border)] bg-white px-5 py-3 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Clear</button>}
          </form>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="eco-container">
          {state.status === "loading" && (
            <CategoryGridSkeleton count={8} columns="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" label="Loading waste categories" />
          )}
          {state.status === "error" && <ErrorState message={state.error} onRetry={doRetry} />}
          {state.status === "ready" && categories.length === 0 && (
            <EmptyState
              title={search ? "No categories match your search" : "No active categories yet"}
              description={search ? "Try a different name, or clear the search to see all active categories." : "Categories will appear here once an administrator adds them."}
              action={search ? <button type="button" onClick={onClear} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Clear search</button> : <Link href="/services" className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Explore services</Link>}
            />
          )}

          {state.status === "ready" && categories.length > 0 && (
            <>
              <div className="mb-6 flex items-center justify-between gap-4">
                <p className="text-sm text-[var(--muted)]">Showing <span className="font-semibold text-[var(--foreground)]">{categories.length}</span> of {filtered.length} {search ? `result${filtered.length === 1 ? "" : "s"} for "${search}"` : "active categories"}</p>
              </div>

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {categories.map((category: ActiveCategory, index: number) => {
                  const price = formatPricePerUnit(category.pricePerUnit);
                  const detailHref = `/categories/${encodeURIComponent(category.slug)}`;
                  return (
                    <Reveal key={category.id} className="eco-card group flex flex-col overflow-hidden" delay={Math.min(index, 8) * 0.04}>
                      <div className="relative h-44 overflow-hidden bg-[#edf5f1]">
                        <SafeImage
                          src={category.imageUrl}
                          alt={category.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                          fallback={<div className="flex h-full items-center justify-center text-[var(--primary)]/45"><Icons.recycle size={42} /></div>}
                        />
                        {price !== null && <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[var(--primary)] shadow-sm">{price} / unit</span>}
                      </div>
                      <div className="flex flex-1 flex-col p-5">
                        <div className="flex items-start justify-between gap-3">
                          <h2 className="text-lg font-semibold text-[var(--foreground)]">
                            <Link href={detailHref} className="hover:text-[var(--primary)]">{category.name}</Link>
                          </h2>
                          <span className="inline-flex shrink-0 rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--primary)]">Active</span>
                        </div>
                        <p className="mt-2 line-clamp-3 text-sm leading-6 text-[var(--muted)]">{category.description || "Recyclable materials handled through the EcoCycle collection workflow."}</p>
                        <div className="mt-4 flex-1">
                          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Accepted items</p>
                          {Array.isArray(category.acceptedWaste) && category.acceptedWaste.length > 0 ? (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {category.acceptedWaste.slice(0, 4).map((item) => <span key={item} className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] text-gray-700 ring-1 ring-inset ring-[var(--border)]">{item}</span>)}
                              {category.acceptedWaste.length > 4 && <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] text-[var(--muted)]">+{category.acceptedWaste.length - 4} more</span>}
                            </div>
                          ) : (
                            <p className="mt-2 text-sm text-[var(--muted)]">See request form for details.</p>
                          )}
                        </div>
                        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                          <Link href={detailHref} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--primary)] hover:underline">Learn more <Icons.arrowRight size={14} /></Link>
                          <PickupButton className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--foreground)] hover:text-[var(--primary)] disabled:cursor-wait disabled:opacity-70">Request pickup</PickupButton>
                        </div>
                      </div>
                    </Reveal>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-3">
                  <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
                  <span className="text-sm text-[var(--muted)]">Page <span className="font-semibold text-[var(--foreground)]">{safePage}</span> of {totalPages}</span>
                  <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-50">Next</button>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}