import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Services | EcoCycle",
  description:
    "Implemented EcoCycle workflows: multi-category requests, service-area pickup details, operator assignment, collected-weight records, processing results, backend fees, Stripe test-mode checkout, and notifications.",
};

const SERVICES = [
  {
    title: "Multi-category collection requests",
    description:
      "Customers can submit one request with multiple active waste categories and a quantity and unit for each item, along with waste details, pickup address, and preferred pickup time.",
    href: "/dashboard/requests/new",
    cta: "Create a request",
  },
  {
    title: "Service-area based pickup details",
    description:
      "Requests include a service area chosen from the active service areas configured in the platform, together with the pickup address supplied by the customer.",
    href: "/login",
    cta: "Log in to continue",
  },
  {
    title: "Operator assignment and status workflow",
    description:
      "Administrators review requests and assign operators. Operators and administrators update the request through the collection statuses recorded in the application.",
    href: "/login",
    cta: "Open your dashboard",
  },
  {
    title: "Collected-weight recording",
    description:
      "Operators record the actual collected weight for request items. That recorded weight is used in the fee information prepared by the backend.",
    href: "/login",
    cta: "Log in",
  },
  {
    title: "Recycling processing results",
    description:
      "Administrators record processing results for collected items, including recyclable and non-recyclable quantities and processing notes where available.",
    href: "/about",
    cta: "See the process",
  },
  {
    title: "Backend fee calculation and Stripe checkout",
    description:
      "Fees are calculated from configured category prices and recorded collection data. Where Stripe test-mode is configured, the platform creates a checkout session for the calculated amount.",
    href: "/login",
    cta: "Review payments",
  },
  {
    title: "Notifications",
    description:
      "Notifications are recorded as requests progress so users can check updates in the notifications area of their dashboard.",
    href: "/login",
    cta: "Log in to view notices",
  },
] as const;

export default function ServicesPage() {
  return (
    <main className="flex-1 bg-[#f4f8f5]">
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-green-100 bg-white p-8 shadow-sm sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-wide text-green-700">
            Services
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
            Implemented recycling collection workflows
          </h1>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-gray-600">
            These are the workflows the current EcoCycle application supports.
            Availability depends on the active categories, service areas,
            accounts, and payment configuration present in the system.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/waste-categories"
              className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white transition hover:bg-green-800"
            >
              Browse waste categories
            </Link>
            <Link
              href="/about"
              className="rounded-lg border border-green-200 px-5 py-3 font-semibold text-green-700 transition hover:bg-green-50"
            >
              Learn how it works
            </Link>
          </div>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((service) => (
            <section
              key={service.title}
              className="flex flex-col rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
            >
              <h2 className="text-xl font-bold text-gray-900">
                {service.title}
              </h2>
              <p className="mt-3 flex-1 text-sm leading-6 text-gray-600">
                {service.description}
              </p>
              <Link
                href={service.href}
                className="mt-5 inline-flex w-fit rounded-lg bg-green-50 px-4 py-2 text-sm font-semibold text-green-700 transition hover:bg-green-100"
              >
                {service.cta}
              </Link>
            </section>
          ))}
        </div>

        <section className="mt-8 rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
          <h2 className="text-2xl font-bold text-gray-900">Get started</h2>
          <p className="mt-3 max-w-3xl leading-7 text-gray-600">
            Review the active categories, then sign in to submit a collection
            request and follow its status in your dashboard.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/waste-categories"
              className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white transition hover:bg-green-800"
            >
              View active categories
            </Link>
            <Link
              href="/dashboard/requests/new"
              className="rounded-lg border border-green-200 px-5 py-3 font-semibold text-green-700 transition hover:bg-green-50"
            >
              New collection request
            </Link>
          </div>
        </section>
      </section>
    </main>
  );
}
