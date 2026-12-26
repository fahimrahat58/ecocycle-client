"use client";

import { useCallback, useState } from "react";
import { PaginationBar } from "@/components/ui/pagination-bar";
import Link from "next/link";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, StatusBadge } from "@/components/customer/feedback";
import { AdminCategoryListSkeleton } from "@/components/ui/skeletons";
import { useToast } from "@/components/ui/toast";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  deleteAdminCategory,
  listAdminCategories,
  setAdminCategoryStatus,
  type CategoryListData,
} from "@/lib/admin-api";
import { getApiMessage } from "@/lib/api";
import { syncAfterAdminMasterDataMutation } from "@/lib/resource-sync";
import { formatDate } from "@/lib/request-display";

type StatusFilter = "all" | "active" | "inactive";

export default function AdminCategoriesPage() {
  const { call, session, isAdmin } = useAdminApi();
  const toast = useToast();
  const confirm = useConfirm();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const load = useCallback(
    async (): Promise<CategoryListData> =>
      listAdminCategories(call, {
        page,
        limit,
        search: search || undefined,
        status: status === "all" ? undefined : status,
      }),
    [call, page, limit, search, status],
  );

  const { state, refetch } = useCustomerResource<CategoryListData>(
    `admin-categories:${session?.user?.id ?? "anon"}:${page}:${limit}:${search}:${status}`,
    load,
    isAdmin,
  );
  const data = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const applySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleToggle = async (id: string, nextActive: boolean) => {
    if (busyId) return;
    const label = nextActive ? "activate" : "deactivate";
    const ok = await confirm({ title: `${nextActive ? "Activate" : "Deactivate"} category?`, description: `Are you sure you want to ${label} this category?`, confirmLabel: nextActive ? "Activate" : "Deactivate", tone: nextActive ? "default" : "warning" });
    if (!ok) return;
    setBusyId(id);
    setActionError("");
    setActionSuccess("");
    try {
      await setAdminCategoryStatus(call, id, nextActive);
      syncAfterAdminMasterDataMutation("category");
      await refetch();
      setActionSuccess(`Category ${nextActive ? "activated" : "deactivated"} successfully.`);
      toast.success(`Category ${nextActive ? "activated" : "deactivated"} successfully.`);
    } catch (err) {
      setActionError(getApiMessage(err));
      toast.error("Category update failed", getApiMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (busyId) return;
    const ok = await confirm({ title: "Delete category?", description: `Delete "${name}"? If it is referenced by collection requests, it will be deactivated instead of deleted.`, confirmLabel: "Delete", cancelLabel: "Cancel", tone: "danger" });
    if (!ok) return;
    setBusyId(id);
    setActionError("");
    setActionSuccess("");
    try {
      const result = await deleteAdminCategory(call, id);
      syncAfterAdminMasterDataMutation("category");
      await refetch();
      const msg = result.action === "deactivated"
        ? `Category was referenced by ${result.referenceCount} collection request(s) and was deactivated instead of deleted.`
        : "Category deleted successfully.";
      setActionSuccess(msg);
      toast.success(msg);
    } catch (err) {
      setActionError(getApiMessage(err));
      toast.error("Category delete failed", getApiMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell
      title="Waste categories"
      description="Create, update, and manage waste categories."
      actions={<Link href="/admin/dashboard/categories/new" className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">New category</Link>}
    >
      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_auto_auto] lg:items-end">
        <form onSubmit={applySearch} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="cat-search" className="mb-1 block text-sm font-medium text-gray-700">Search by name</label>
            <input id="cat-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" placeholder="e.g. Plastic" />
          </div>
          <button type="submit" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Search</button>
        </form>
        <div>
          <label htmlFor="cat-status" className="mb-1 block text-sm font-medium text-gray-700">Status</label>
          <select id="cat-status" value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1); }}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        {data && !loading && !error && <p className="text-sm text-[var(--muted)]">{data.pagination.total} categor{data.pagination.total === 1 ? "y" : "ies"} total</p>}
      </div>

      {actionSuccess && <div role="status" className="mb-4 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">{actionSuccess}</div>}
      {actionError && <div role="alert" className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{actionError}</div>}

      {error ? (
        <ErrorState message={error} onRetry={() => void refetch()} />
      ) : loading ? (
        <AdminCategoryListSkeleton count={3} label="Loading categories" />
      ) : !data || data.categories.length === 0 ? (
        <EmptyState title="No categories found" description="Create a category or adjust your filters." action={<Link href="/admin/dashboard/categories/new" className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)]">Create category</Link>} />
      ) : (
        <>
          <div className="space-y-4">
            {data.categories.map((cat) => (
              <article key={cat.id} className="eco-card p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-[var(--foreground)]">{cat.name}</h2>
                      <StatusBadge label={cat.isActive ? "Active" : "Inactive"} tone={cat.isActive ? "bg-[#e7f3ec] text-[#1f7a55]" : "bg-gray-100 text-[var(--muted)]"} />
                    </div>
                    <p className="mt-1 text-sm text-[var(--muted)]">Slug: <span className="font-mono">{cat.slug}</span></p>
                    <p className="mt-2 text-sm text-gray-700 line-clamp-2">{cat.description}</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">Price per unit: {typeof cat.pricePerUnit === "number" ? cat.pricePerUnit : "Not set"}</p>
                    <p className="mt-2 text-xs text-[var(--muted)]">Created {formatDate(cat.createdAt)} - Updated {formatDate(cat.updatedAt)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/admin/dashboard/categories/${cat.id}`} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">View / Edit</Link>
                    <button type="button" disabled={busyId === cat.id} onClick={() => void handleToggle(cat.id, !cat.isActive)}
                      className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-60">
                      {busyId === cat.id ? "Working..." : cat.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button type="button" disabled={busyId === cat.id} onClick={() => void handleDelete(cat.id, cat.name)}
                      className="rounded-lg bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60">
                      Delete
                    </button>
                  </div>
                </div>
                <div className="mt-4 border-t pt-4">
                  <p className="text-xs font-medium text-[var(--muted)]">Accepted waste</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {cat.acceptedWaste.map((item) => (
                      <span key={item} className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">{item}</span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
          <PaginationBar page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} limit={limit} onPageChange={(p)=>setPage(p)} onLimitChange={(n)=>{setLimit(n); setPage(1);}} itemLabel="categories" />
        </>
      )}
    </AdminShell>
  );
}
