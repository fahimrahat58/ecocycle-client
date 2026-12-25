import type { Metadata } from "next";
import Link from "next/link";
import { Icons } from "@/components/ui/icons";
import { PickupButton } from "@/components/pickup-cta";
import { CollectionServices } from "./collection-services";
import { Reveal } from "@/components/motion/reveal";

export const metadata: Metadata = {
  title: "Services | EcoCycle",
  description: "Explore EcoCycle services for waste pickup requests, tracking, operator collection, and responsible recycling processing.",
};

// These are platform capabilities, not collection services. Customer-facing
// collection services are derived from ACTIVE WasteCategory records below.
const capabilities = [
  {
    icon: <Icons.file size={24} />,
    title: "Waste pickup requests",
    text: "Customers can submit multi-category collection requests with preferred schedule, service area, and pickup details.",
    points: ["Multiple waste categories per request", "Preferred pickup date & time", "Service-area based availability"],
  },
  {
    icon: <Icons.clock size={24} />,
    title: "Request tracking",
    text: "Every request moves through clear statuses so customers always know what is happening next.",
    points: ["Real-time status visibility", "Payment and completion tracking", "Notifications for important updates"],
  },
  {
    icon: <Icons.truck size={24} />,
    title: "Operator collection",
    text: "Verified operators receive assignments, confirm schedules, collect waste, and record actual collected weights.",
    points: ["Assigned request workflow", "Schedule confirmation", "Actual collected weight records"],
  },
  {
    icon: <Icons.recycle size={24} />,
    title: "Recycling & processing",
    text: "Collected materials are processed with recorded outcomes so recycling impact is transparent and measurable.",
    points: ["Recyclable vs non-recyclable outcomes", "Processing completion records", "Customer-visible recycling results"],
  },
  {
    icon: <Icons.wallet size={24} />,
    title: "Transparent pricing & payment",
    text: "Fees are calculated from collected category pricing and actual data, with secure online payment for customers.",
    points: ["Category-based pricing", "Final amount before payment", "Secure Stripe checkout"],
  },
  {
    icon: <Icons.message size={24} />,
    title: "EcoCycle Assistant",
    text: "A built-in assistant helps users understand platform features, request flow, and recycling guidance.",
    points: ["EcoCycle-specific answers", "Practical recycling tips", "Available inside the dashboard"],
  },
];

export default function ServicesPage() {
  return (
    <main className="flex-1 bg-[var(--background)]">
      <section className="border-b border-[var(--border)] bg-[linear-gradient(135deg,#f3f9f6_0%,#ffffff_55%,#eef7f2_100%)]">
        <div className="eco-container py-16 lg:py-20">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Our services</p>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">Everything EcoCycle does  -  in one connected workflow.</h1>
            <p className="mt-6 text-base leading-8 text-[var(--muted)]">
              EcoCycle covers the full lifecycle of waste collection and recycling. From the moment a customer submits a request to the moment materials are processed, every step is tracked and managed.
            </p>
          </div>
        </div>
      </section>

      <CollectionServices />

      <section className="py-16 sm:py-20">
        <div className="eco-container">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Platform capabilities</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">How EcoCycle supports every pickup</h2>
            <p className="mt-3 text-base leading-7 text-[var(--muted)]">
              These capabilities power every collection service, from request submission through transparent payment and recycling results.
            </p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {capabilities.map((s, index) => (
              <Reveal key={s.title} className="eco-card flex flex-col p-6" delay={Math.min(index, 6) * 0.04}>
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">{s.icon}</span>
                <h3 className="mt-5 text-xl font-semibold text-[var(--foreground)]">{s.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{s.text}</p>
                <ul className="mt-5 space-y-2.5">
                  {s.points.map((p) => (
                    <li key={p} className="flex items-start gap-2.5 text-sm text-gray-700">
                      <span className="mt-0.5 text-[var(--primary)]"><Icons.checkCircle size={16} /></span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-[var(--border)] bg-white py-16 sm:py-20">
        <div className="eco-container grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">How the workflow connects</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)]">One platform, three roles, one clear process.</h2>
            <p className="mt-4 text-base leading-7 text-[var(--muted)]">EcoCycle is designed so each role sees what they need  -  no confusion, no missing handoffs.</p>
            <div className="mt-8 space-y-4">
              {[
                { role: "Customers", text: "Request pickups, track status, pay securely, and view recycling results." },
                { role: "Operators", text: "See assigned jobs, confirm schedules, collect waste, and record real weights." },
                { role: "Administrators", text: "Manage categories, service areas, approvals, pricing, operators, and processing outcomes." },
              ].map((r, index) => (
                <Reveal key={r.role} className="flex gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4" delay={Math.min(index, 3) * 0.05}>
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[var(--primary)] shadow-sm"><Icons.user size={18} /></span>
                  <div>
                    <p className="font-semibold text-[var(--foreground)]">{r.role}</p>
                    <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{r.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
          <div className="overflow-hidden rounded-[1.5rem] border border-[var(--border)] shadow-sm">
            <img src="https://images.unsplash.com/photo-1604187351574-c75ca79f5807?auto=format&fit=crop&w=1200&q=80" alt="Waste bins ready for organized collection" className="h-[340px] w-full object-cover sm:h-[440px]" />
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="eco-container">
          <div className="rounded-[1.75rem] border border-[#1a4a39] bg-[linear-gradient(135deg,#123c2d_0%,#1a5a42_100%)] px-8 py-12 text-white sm:px-12">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Need a pickup? We make it simple.</h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-emerald-50/80">Create an account, choose your waste categories, and schedule a collection in minutes.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <PickupButton className="inline-flex items-center justify-center rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-[#123c2d] hover:bg-emerald-50 disabled:cursor-wait disabled:opacity-80">Request Waste Pickup</PickupButton>
                <Link href="/waste-categories" className="inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/10">View categories</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
