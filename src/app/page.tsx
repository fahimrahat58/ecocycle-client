"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import type { ActiveCategory, Pagination } from "@/lib/customer-api";
import { formatPricePerUnit } from "@/lib/media";
import { Icons } from "@/components/ui/icons";
import { EmptyState, ErrorState } from "@/components/customer/feedback";
import { CategoryGridSkeleton } from "@/components/ui/skeletons";
import { SafeImage } from "@/components/ui/safe-image";
import { PickupButton } from "@/components/pickup-cta";
import { Reveal } from "@/components/motion/reveal";

type ActiveCategoriesResponse = { success: boolean; message: string; data: { categories: ActiveCategory[]; pagination: Pagination } };
type PreviewStatus = "loading" | "ready" | "error";

export default function Home() {
  const [status, setStatus] = useState<PreviewStatus>("loading");
  const [categories, setCategories] = useState<ActiveCategory[]>([]);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setStatus("loading");
      try {
        const payload = await apiRequest<ActiveCategoriesResponse>("/categories/active?page=1&limit=6");
        if (cancelled) return;
        setCategories(Array.isArray(payload.data?.categories) ? payload.data.categories : []);
        setStatus("ready");
      } catch {
        if (!cancelled) { setCategories([]); setStatus("error"); }
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [reloadToken]);

  return (
    <main className="flex-1 bg-[var(--background)]">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-[var(--border)] bg-[linear-gradient(135deg,#f3f9f6_0%,#ffffff_45%,#eef7f2_100%)]">
        <div className="eco-grid-bg pointer-events-none absolute inset-0 opacity-60" />
        <div className="eco-container relative grid gap-12 py-16 lg:grid-cols-2 lg:items-center lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#cfe3d8] bg-white/80 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--primary)] shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary)]" /> Smart waste collection & recycling
            </span>
            <h1 className="mt-6 max-w-2xl text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl lg:text-6xl">
              Cleaner communities start with <span className="text-[var(--primary)]">smarter collection.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-[var(--muted)] sm:text-lg">
              EcoCycle makes recycling simple  -  request pickups, track collection in real time, and see the real outcome of your waste. Transparent for customers, efficient for operators, controlled for admins.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/services" className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-white px-6 py-3.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">
                Services
              </Link>
              <PickupButton
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[var(--primary-hover)] disabled:cursor-wait disabled:opacity-80"
                icon={<Icons.arrowRight size={16} />}
              >
                Request Waste Pickup
              </PickupButton>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-4 text-sm text-[var(--muted)]">
              <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"><Icons.checkCircle size={16} /></span>Track every request</div>
              <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"><Icons.checkCircle size={16} /></span>Role-based dashboards</div>
              <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"><Icons.checkCircle size={16} /></span>Transparent processing</div>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-4 -z-0 rounded-[2rem] bg-[#dfeee7]/60 blur-2xl" />
            <div className="relative overflow-hidden rounded-[1.75rem] border border-[var(--border)] bg-white p-3 shadow-[var(--shadow-md)]">
              <img src="https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=1200&q=80" alt="Sorted recyclable materials ready for responsible collection" className="h-[280px] w-full rounded-[1.1rem] object-cover sm:h-[380px] lg:h-[460px]" />
              <div className="absolute bottom-7 left-7 right-7 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/70 bg-white/92 p-4 shadow-sm backdrop-blur">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">End-to-end workflow</p>
                  <p className="mt-1 text-sm font-semibold text-[var(--foreground)]">Request ? Collect ? Process ? Pay</p>
                </div>
                <div className="rounded-2xl border border-[#cfe3d8] bg-[#123c2d]/92 p-4 text-white shadow-sm backdrop-blur">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-100/80">Built for impact</p>
                  <p className="mt-1 text-sm font-semibold">Make recycling visible and accountable.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories preview */}
      <section className="py-16 sm:py-20">
        <div className="eco-container">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Waste categories</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">What we collect</h2>
              <p className="mt-3 text-base leading-7 text-[var(--muted)]">Browse the active categories configured by EcoCycle administrators. Every card below comes from live platform data.</p>
            </div>
            <Link href="/waste-categories" className="inline-flex items-center gap-2 self-start rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">View all categories <Icons.arrowRight size={15} /></Link>
          </div>

          <div className="mt-10">
            {status === "loading" && (
              <CategoryGridSkeleton count={3} columns="sm:grid-cols-2 lg:grid-cols-3" label="Loading waste categories" />
            )}
            {status === "error" && <ErrorState message="We couldn't load categories right now. Please check your connection and try again." onRetry={() => setReloadToken((v) => v + 1)} />}
            {status === "ready" && categories.length === 0 && (
              <EmptyState title="No active categories yet" description="Categories will appear here once an administrator adds them. You can still explore how EcoCycle works." action={<Link href="/services" className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Explore services</Link>} />
            )}
            {status === "ready" && categories.length > 0 && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {categories.map((category, index) => {
                  const price = formatPricePerUnit(category.pricePerUnit);
                  const detailHref = `/categories/${encodeURIComponent(category.slug)}`;
                  return (
                    <Reveal key={category.id} className="eco-card group flex flex-col overflow-hidden" delay={Math.min(index, 6) * 0.05}>
                      <div className="relative h-48 overflow-hidden bg-[#edf5f1]">
                        <SafeImage
                          src={category.imageUrl}
                          alt={category.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                          fallback={<div className="flex h-full items-center justify-center text-[var(--primary)]/50"><Icons.recycle size={40} /></div>}
                        />
                        {price !== null && <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[var(--primary)] shadow-sm">{price} / unit</span>}
                      </div>
                      <div className="flex flex-1 flex-col p-5">
                        <h3 className="text-lg font-semibold text-[var(--foreground)]">
                          <Link href={detailHref} className="hover:text-[var(--primary)]">{category.name}</Link>
                        </h3>
                        <p className="mt-2 line-clamp-2 text-sm leading-6 text-[var(--muted)]">{category.description || "Accepted recyclable materials handled through the EcoCycle collection workflow."}</p>
                        <div className="mt-5 flex items-center justify-between gap-3">
                          <span className="text-xs font-medium text-[var(--muted)]">{Array.isArray(category.acceptedWaste) && category.acceptedWaste.length > 0 ? `${category.acceptedWaste.length} accepted items` : "Active category"}</span>
                          <Link href={detailHref} className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--primary)] hover:underline">Learn more <Icons.arrowRight size={14} /></Link>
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

      {/* Why choose us */}
      <section className="border-y border-[var(--border)] bg-white py-16 sm:py-20">
        <div className="eco-container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Why choose EcoCycle</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">A platform built for real recycling operations</h2>
            <p className="mt-4 text-base leading-7 text-[var(--muted)]">Not just a request form  -  EcoCycle manages the full lifecycle from pickup to processing with clarity for everyone involved.</p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: <Icons.truck size={22} />, title: "Easy pickup requests", text: "Submit multi-category requests with preferred schedule and service area in a few guided steps." },
              { icon: <Icons.clock size={22} />, title: "Real-time tracking", text: "Follow every status update from review and assignment to collection, payment, and completion." },
              { icon: <Icons.shield size={22} />, title: "Transparent workflow", text: "Role-based dashboards keep customers, operators, and admins aligned with clear responsibilities." },
              { icon: <Icons.recycle size={22} />, title: "Responsible recycling", text: "Collected weights and processing results are recorded so recycling outcomes are visible, not assumed." },
            ].map((f, index) => (
              <Reveal key={f.title} className="eco-card p-6" delay={Math.min(index, 4) * 0.05}>
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">{f.icon}</span>
                <h3 className="mt-5 text-lg font-semibold text-[var(--foreground)]">{f.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{f.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16 sm:py-20">
        <div className="eco-container">
          <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">How it works</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">From request to recycled  -  in five clear steps</h2>
              <p className="mt-4 text-base leading-7 text-[var(--muted)]">EcoCycle keeps the process structured so nothing gets lost between request, pickup, and processing.</p>
              <div className="mt-8 rounded-2xl border border-[var(--border)] bg-[#123c2d] p-6 text-white">
                <p className="text-sm font-semibold text-emerald-100">Ready to make a difference?</p>
                <p className="mt-2 text-sm leading-6 text-emerald-50/80">Create your account and schedule your first pickup in minutes.</p>
                <Link href="/register" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#123c2d] hover:bg-emerald-50">Create free account <Icons.arrowRight size={15} /></Link>
              </div>
            </div>
            <ol className="space-y-4">
              {[
                { title: "Submit a collection request", desc: "Choose waste categories, quantities, service area, and your preferred pickup time." },
                { title: "Admin reviews & assigns", desc: "An administrator reviews the request, approves it, and assigns a verified operator." },
                { title: "Operator collects the waste", desc: "The operator confirms the schedule, collects materials, and records actual weights." },
                { title: "Fee calculated & payment made", desc: "The final fee is calculated from collected data and the customer pays securely online." },
                { title: "Waste is processed & recycled", desc: "Processing results are recorded, showing recyclable and non-recyclable outcomes." },
              ].map((step, i) => (
                <li key={step.title}>
                  <Reveal className="eco-card flex gap-4 p-5" delay={Math.min(i, 5) * 0.04}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-sm font-bold text-[var(--primary)]">{i + 1}</span>
                    <div>
                      <h3 className="font-semibold text-[var(--foreground)]">{step.title}</h3>
                      <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{step.desc}</p>
                    </div>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Awareness / impact */}
      <section className="border-y border-[var(--border)] bg-white py-16 sm:py-20">
        <div className="eco-container grid gap-10 lg:grid-cols-2 lg:items-center">
          <div className="overflow-hidden rounded-[1.5rem] border border-[var(--border)] shadow-sm">
            <img src="https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1200&q=80" alt="Green plants representing environmental renewal" className="h-[320px] w-full object-cover sm:h-[420px]" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Recycling awareness</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">Small actions, measurable environmental impact</h2>
            <p className="mt-4 text-base leading-7 text-[var(--muted)]">Proper sorting and timely collection reduce landfill pressure, conserve resources, and keep recyclable materials in use. EcoCycle helps communities turn good intentions into organized action.</p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {[
                { k: "Reduce", v: "Less waste sent to landfills through proper collection." },
                { k: "Recover", v: "Valuable materials returned to the recycling stream." },
                { k: "Track", v: "See actual collected and processed quantities." },
                { k: "Improve", v: "Build better habits with a simple, guided workflow." },
              ].map((item, index) => (
                <Reveal key={item.k} className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4" delay={Math.min(index, 4) * 0.05}>
                  <p className="text-sm font-semibold text-[var(--primary)]">{item.k}</p>
                  <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{item.v}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Accountability & transparency (additional section) */}
      <section className="py-16 sm:py-20">
        <div className="eco-container">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Accountability</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">Clear records from pickup to payment</h2>
            <p className="mt-4 text-base leading-7 text-[var(--muted)]">Every stage of a collection is recorded in the platform, so customers, operators, and administrators work from the same facts.</p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              { icon: <Icons.clipboard size={22} />, title: "Verified quantities", text: "Operators record actual collected weights per category, with optional collection notes and proof images." },
              { icon: <Icons.wallet size={22} />, title: "Server-calculated fees", text: "Final fees are computed from recorded weights and saved unit prices, never from arbitrary client-typed amounts." },
              { icon: <Icons.bell size={22} />, title: "Timely updates", text: "In-app notifications keep customers informed about approval, scheduling, collection, fees, and payment status." },
            ].map((item, index) => (
              <Reveal key={item.title} className="eco-card p-6" delay={Math.min(index, 3) * 0.05}>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#e9f5ee] text-[var(--primary)]">{item.icon}</span>
                <h3 className="mt-5 text-lg font-semibold text-[var(--foreground)]">{item.title}</h3>
                <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{item.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 sm:py-20">
        <div className="eco-container">
          <div className="overflow-hidden rounded-[1.75rem] border border-[#1a4a39] bg-[linear-gradient(135deg,#123c2d_0%,#1a5a42_100%)] px-8 py-12 text-white sm:px-12">
            <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-100/80">Start today</p>
                <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Make waste collection simpler for everyone.</h2>
                <p className="mt-4 max-w-2xl text-base leading-7 text-emerald-50/80">Join EcoCycle to schedule pickups, track progress, and support responsible recycling in your community.</p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
                <Link href="/register" className="inline-flex items-center justify-center rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-[#123c2d] hover:bg-emerald-50">Create an account</Link>
                <Link href="/waste-categories" className="inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/10">Browse categories</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
