import type { Metadata } from "next";
import Link from "next/link";
import { Icons } from "@/components/ui/icons";
import { Reveal } from "@/components/motion/reveal";

export const metadata: Metadata = {
  title: "About Us | EcoCycle",
  description: "Learn about EcoCycle's mission to make waste collection and recycling transparent, organized, and impactful.",
};

const values = [
  { icon: <Icons.shield size={22} />, title: "Transparency", text: "Clear statuses, real collected weights, and visible processing outcomes  -  no guesswork." },
  { icon: <Icons.recycle size={22} />, title: "Responsibility", text: "We promote proper sorting and accountable handling of recyclable materials." },
  { icon: <Icons.truck size={22} />, title: "Reliability", text: "A structured workflow connects customers, operators, and admins so pickups actually happen." },
  { icon: <Icons.leaf size={22} />, title: "Sustainability", text: "Every organized pickup helps keep recoverable materials out of landfills." },
];

export default function AboutPage() {
  return (
    <main className="flex-1 bg-[var(--background)]">
      <section className="border-b border-[var(--border)] bg-[linear-gradient(135deg,#f3f9f6_0%,#ffffff_55%,#eef7f2_100%)]">
        <div className="eco-container grid gap-10 py-16 lg:grid-cols-2 lg:items-center lg:py-20">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">About EcoCycle</p>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl">Making recycling organized, visible, and easy.</h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-[var(--muted)]">
              EcoCycle is a waste collection and recycling management platform built to connect households and businesses with responsible collection services. We replace uncertainty with a clear, trackable workflow.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/services" className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Our services <Icons.arrowRight size={16} /></Link>
              <Link href="/register" className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-white px-5 py-3 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">Get started</Link>
            </div>
          </div>
          <div className="overflow-hidden rounded-[1.5rem] border border-[var(--border)] bg-white p-2 shadow-[var(--shadow-md)]">
            <img src="https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=1200&q=80" alt="Sorted recyclables prepared for pickup" className="h-[320px] w-full rounded-[1rem] object-cover sm:h-[420px]" />
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="eco-container grid gap-8 lg:grid-cols-2">
          <Reveal className="eco-card p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">Our mission</p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-[var(--foreground)]">Simplify responsible waste management for everyone.</h2>
            <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
              We believe recycling should be convenient and trustworthy. EcoCycle gives customers an easy way to request pickups, helps operators work with clear assignments, and gives administrators the tools to manage categories, service areas, pricing, and processing outcomes.
            </p>
            <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
              By making the full lifecycle visible  -  from request to collection to recycling  -  we help communities build better habits and reduce waste going to landfills.
            </p>
          </Reveal>
          <Reveal className="eco-card p-8" delay={0.06}>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--primary)]">Our vision</p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-[var(--foreground)]">A future where every recyclable finds its right place.</h2>
            <p className="mt-4 text-sm leading-7 text-[var(--muted)]">
              We envision communities where waste collection is not a hassle but a smooth, digital experience  -  and where people can see the real impact of their recycling efforts through transparent records and outcomes.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {["Cleaner neighborhoods", "Accountable operations", "Data-informed decisions", "Real recycling impact"].map((item) => (
                <div key={item} className="flex items-center gap-2 rounded-lg bg-[var(--surface-muted)] px-3 py-2.5 text-sm text-[var(--foreground)]">
                  <span className="text-[var(--primary)]"><Icons.checkCircle size={16} /></span>{item}
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="border-y border-[var(--border)] bg-white py-16 sm:py-20">
        <div className="eco-container">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Our values</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">Principles that guide EcoCycle</h2>
            <p className="mt-4 text-base leading-7 text-[var(--muted)]">The platform is designed around clarity, accountability, and environmental responsibility.</p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {values.map((v, index) => (
              <Reveal key={v.title} className="eco-card p-6" delay={Math.min(index, 4) * 0.05}>
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">{v.icon}</span>
                <h3 className="mt-5 text-lg font-semibold text-[var(--foreground)]">{v.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{v.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="eco-container grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">Why it matters</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">Waste management is a community responsibility</h2>
            <p className="mt-4 text-base leading-7 text-[var(--muted)]">
              When recyclable materials are mixed with general waste, valuable resources are lost and landfills grow. Organized collection and proper processing make a real difference  -  but only when the process is easy to follow.
            </p>
            <p className="mt-4 text-base leading-7 text-[var(--muted)]">
              EcoCycle brings structure to that process. Customers know what to request, operators know where to go, and admins can measure what was actually collected and recycled.
            </p>
            <Link href="/waste-categories" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--primary)] hover:underline">See what we collect <Icons.arrowRight size={15} /></Link>
          </div>
          <div className="overflow-hidden rounded-[1.5rem] border border-[var(--border)] shadow-sm">
            <img src="https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1200&q=80" alt="Green plants symbolizing environmental renewal" className="h-[340px] w-full object-cover sm:h-[420px]" />
          </div>
        </div>
      </section>

      <section className="pb-16 sm:pb-20">
        <div className="eco-container">
          <div className="rounded-[1.75rem] border border-[#1a4a39] bg-[linear-gradient(135deg,#123c2d_0%,#1a5a42_100%)] px-8 py-12 text-white sm:px-12">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Be part of a cleaner future.</h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-emerald-50/80">Create an EcoCycle account and make your next pickup simple, trackable, and responsible.</p>
              </div>
              <Link href="/register" className="inline-flex items-center justify-center rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-[#123c2d] hover:bg-emerald-50">Create an account</Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
