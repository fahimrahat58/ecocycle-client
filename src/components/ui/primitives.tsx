"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { PRESS_TRANSITION } from "@/components/motion/app-motion";
import type { ReactNode } from "react";

const MotionLink = motion.create(Link);

type Tone = "green" | "blue" | "amber" | "slate";

const tones: Record<Tone, string> = {
  green: "bg-[#e7f3ec] text-[#1f7a55]",
  blue: "bg-[#eaf2fb] text-[#2f6fb0]",
  amber: "bg-[#fbf3dd] text-[#a16207]",
  slate: "bg-[#f1f5f3] text-[#4f6359]",
};

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--primary)]">{eyebrow}</p>}
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--foreground)] sm:text-4xl">{title}</h1>
        {description && <p className="mt-3 text-sm leading-7 text-[var(--muted)] sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon,
  tone = "green",
  detail,
}: {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone?: Tone;
  detail?: string;
}) {
  return (
    <motion.div
      className="eco-card p-5 sm:p-6"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[var(--muted)]">{label}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-[var(--foreground)]">{value}</p>
          {detail && <p className="mt-2 text-xs text-[var(--muted)]">{detail}</p>}
        </div>
        <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>{icon}</span>
      </div>
    </motion.div>
  );
}

export function SectionCard({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.section
      className={`eco-card min-w-0 p-6 ${className}`.trim()}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.26, ease: "easeOut" }}
    >
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[var(--foreground)]">{title}</h2>
          {description && <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

export function MiniEmpty({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-muted)] px-5 py-8 text-center">
      <p className="font-medium text-[var(--foreground)]">{title}</p>
      <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>
    </div>
  );
}

export function TableWrap({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-white">{children}</div>;
}

export function Th({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <th className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-[var(--muted)] ${className}`.trim()}>{children}</th>;
}
export function Td({ children, className = "", colSpan }: { children: ReactNode; className?: string; colSpan?: number }) {
  return <td colSpan={colSpan} className={`px-4 py-3.5 text-sm text-gray-700 align-top ${className}`.trim()}>{children}</td>;
}

export function ActionLink({ href, children }: { href: string; children: ReactNode }) {
  return <MotionLink href={href} whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }} transition={PRESS_TRANSITION} className="inline-flex items-center rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--surface-muted)]">{children}</MotionLink>;
}

export function PrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return <MotionLink href={href} whileHover={{ y: -1 }} whileTap={{ scale: 0.98 }} transition={PRESS_TRANSITION} className="inline-flex items-center justify-center rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">{children}</MotionLink>;
}

export function StatusBadge({ label, tone }: { label: string; tone: string }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ring-black/5 ${tone}`}>{label}</span>;
}