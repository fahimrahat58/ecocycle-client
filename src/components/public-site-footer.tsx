"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { apiRequest } from "@/lib/api";
import type { ApiEnvelope, CategoryListData } from "@/lib/customer-api";
import { Icons } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeletons";
import { PickupButton } from "@/components/pickup-cta";

const HIDDEN_PREFIXES = ["/dashboard", "/admin", "/operator", "/payment"] as const;

function XIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>
  );
}

export function PublicSiteFooter() {
  const pathname = usePathname();
  const hidden = HIDDEN_PREFIXES.some((p) => pathname.startsWith(p));
  const [categories, setCategories] = useState<{ id: string; name: string; slug: string }[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);

  useEffect(() => {
    if (hidden) return;
    let cancelled = false;
    apiRequest<ApiEnvelope<CategoryListData>>("/categories/active?page=1&limit=6")
      .then((payload) => {
        if (!cancelled) setCategories(payload.data?.categories?.slice(0, 6) ?? []);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoadingCategories(false);
      });
    return () => { cancelled = true; };
  }, [hidden]);

  if (hidden) return null;

  return (
    <footer className="border-t border-[var(--border)] bg-[#123c2d] text-white">
      <div className="eco-container py-14">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-12">
          <div className="md:col-span-2 lg:col-span-3 xl:col-span-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#a7e3c6] ring-1 ring-white/15"><Icons.leaf size={20} /></span>
              <span className="text-xl font-bold tracking-tight">EcoCycle</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-7 text-emerald-50/78">
              A smarter way to manage waste collection and recycling. EcoCycle connects customers, operators, and administrators in one transparent workflow.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <a href="https://x.com" target="_blank" rel="noreferrer" aria-label="EcoCycle on X" className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/8 text-white ring-1 ring-white/10 hover:bg-white/14"><XIcon /></a>
              <a href="https://www.facebook.com" target="_blank" rel="noreferrer" aria-label="EcoCycle on Facebook" className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/8 text-white ring-1 ring-white/10 hover:bg-white/14">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46H15.2c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12Z"/></svg>
              </a>
              <a href="https://www.linkedin.com" target="_blank" rel="noreferrer" aria-label="EcoCycle on LinkedIn" className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/8 text-white ring-1 ring-white/10 hover:bg-white/14">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current"><path d="M20.45 20.45h-3.55v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.47-.9 1.64-1.85 3.37-1.85 3.61 0 4.27 2.37 4.27 5.45v6.29ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM3.56 20.45h3.56V9H3.56v11.45Z"/></svg>
              </a>
            </div>
          </div>

          <div className="lg:col-span-1 xl:col-span-2">
            <h2 className="text-sm font-semibold text-white">Platform</h2>
            <ul className="mt-4 space-y-3 text-sm text-emerald-50/78">
              <li><Link href="/" className="hover:text-white">Home</Link></li>
              <li><Link href="/about" className="hover:text-white">About Us</Link></li>
              <li><Link href="/services" className="hover:text-white">Services</Link></li>
              <li><Link href="/waste-categories" className="hover:text-white">Waste categories</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-1 xl:col-span-2">
            <h2 className="text-sm font-semibold text-white">Account</h2>
            <ul className="mt-4 space-y-3 text-sm text-emerald-50/78">
              <li><Link href="/login" className="hover:text-white">Log in</Link></li>
              <li><Link href="/register" className="hover:text-white">Register</Link></li>
              <li>
                <PickupButton className="text-left hover:text-white disabled:cursor-wait disabled:opacity-70">Request pickup</PickupButton>
              </li>
              <li><Link href="/dashboard" className="hover:text-white">Dashboard</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-1 xl:col-span-2">
            <h2 className="text-sm font-semibold text-white">Waste categories</h2>
            <ul className="mt-4 space-y-3 text-sm text-emerald-50/78" aria-busy={loadingCategories || undefined}>
              {loadingCategories ? (
                Array.from({ length: 4 }).map((_, index) => (
                  <li key={index} aria-hidden="true">
                    <Skeleton className="h-4 w-24 bg-white/10" />
                  </li>
                ))
              ) : categories.length === 0 ? (
                <li><Link href="/waste-categories" className="hover:text-white">All categories</Link></li>
              ) : (
                categories.map((category) => (
                  <li key={category.id}>
                    <Link href={`/categories/${encodeURIComponent(category.slug)}`} className="hover:text-white">{category.name}</Link>
                  </li>
                ))
              )}
            </ul>
          </div>

          <div className="lg:col-span-1 xl:col-span-2">
            <h2 className="text-sm font-semibold text-white">Contact &amp; legal</h2>
            <ul className="mt-4 space-y-3 text-sm text-emerald-50/78">
              <li className="flex gap-3"><span className="mt-0.5 text-[#a7e3c6]"><Icons.mapPin size={16} /></span><span>Service availability depends on active service areas configured in EcoCycle.</span></li>
              <li className="flex gap-3"><span className="mt-0.5 text-[#a7e3c6]"><Icons.message size={16} /></span><a href="mailto:support@ecocycle.local" className="min-w-0 break-all hover:text-white">support@ecocycle.local</a></li>
              <li className="flex gap-3"><span className="mt-0.5 text-[#a7e3c6]"><Icons.phone size={16} /></span><a href="tel:+15550102026" className="hover:text-white">+1 (555) 010-2026</a></li>
            </ul>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-emerald-50/78">
              <Link href="/privacy" className="hover:text-white">Privacy policy</Link>
              <Link href="/terms" className="hover:text-white">Terms &amp; conditions</Link>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-emerald-50/60 sm:flex-row sm:items-center sm:justify-between">
          <p>(c) {new Date().getFullYear()} EcoCycle. All rights reserved.</p>
          <p>Built for cleaner communities and responsible recycling.</p>
        </div>
      </div>
    </footer>
  );
}
