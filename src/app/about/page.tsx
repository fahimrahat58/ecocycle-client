import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About EcoCycle | Recycling Collection Platform",
  description:
    "Learn how EcoCycle handles collection requests, review, operator assignment, collection records, processing results, fees, payments, and notifications.",
};

const PROCESS_STEPS = [
  {
    title: "Customer request",
    description:
      "Customers submit collection requests with waste categories, quantities, pickup location, and preferred pickup time.",
  },
  {
    title: "Review and assignment",
    description:
      "Administrators review requests and assign operators to the collection work.",
  },
  {
    title: "Collection record",
    description:
      "Operators record the collection and the collected weight for the request items.",
  },
  {
    title: "Processing and fee",
    description:
      "Administrators record recycling processing results and calculate the fee from the recorded information.",
  },
  {
    title: "Payment and notices",
    description:
      "Where configured, a Stripe test-mode checkout is created for the calculated fee, and notifications keep users informed.",
  },
] as const;

export default function AboutPage() {
  return (
    <main className="flex-1 bg-[#f4f8f5]">
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-green-100 bg-white p-8 shadow-sm sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-wide text-green-700">
            About EcoCycle
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
            A clear workflow for recycling collection
          </h1>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-gray-600">
            EcoCycle is a recycling collection platform built around the work
            the application actually performs: request creation, review,
            assignment, collection records, processing results, fee
            calculation, payment, and notifications.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-gray-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold text-gray-900">Our mission</h2>
            <p className="mt-4 leading-7 text-gray-600">
              Make recycling collection requests visible from submission
              through collection, processing, fee calculation, and payment.
              The platform gives customers, administrators, and operators a
              shared record of the steps that have been completed.
            </p>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-7 shadow-sm">
            <h2 className="text-2xl font-bold text-gray-900">
              What the platform does
            </h2>
            <p className="mt-4 leading-7 text-gray-600">
              Customers can choose active waste categories and provide
              quantities, service-area pickup details, address, and preferred
              time. Administrators manage categories and service areas, review
              requests, assign operators, record processing results, and
              calculate fees. Operators update status and record collection.
            </p>
          </section>
        </div>

        <section className="mt-8 rounded-2xl border border-green-100 bg-white p-8 shadow-sm sm:p-10">
          <h2 className="text-2xl font-bold text-gray-900 sm:text-3xl">
            How a request moves through EcoCycle
          </h2>
          <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {PROCESS_STEPS.map((step, index) => (
              <li
                key={step.title}
                className="rounded-2xl border border-gray-200 bg-[#f9fbf9] p-5"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-green-100 text-sm font-bold text-green-700">
                  {index + 1}
                </span>
                <h3 className="mt-4 font-bold text-gray-900">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-gray-600">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-8 rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
          <h2 className="text-2xl font-bold text-gray-900">
            Payments and notifications
          </h2>
          <p className="mt-4 max-w-3xl leading-7 text-gray-600">
            Fees are calculated in the backend from recorded collection data.
            When Stripe test-mode is configured, a checkout session is created
            for the calculated amount. Notifications provide updates as the
            request moves through the workflow.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/services"
              className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white transition hover:bg-green-800"
            >
              See implemented services
            </Link>
            <Link
              href="/waste-categories"
              className="rounded-lg border border-green-200 px-5 py-3 font-semibold text-green-700 transition hover:bg-green-50"
            >
              View active categories
            </Link>
          </div>
        </section>
      </section>
    </main>
  );
}
