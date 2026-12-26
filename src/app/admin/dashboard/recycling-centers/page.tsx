"use client";

import { useCallback, useState } from "react";
import { PaginationBar } from "@/components/ui/pagination-bar";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, StatusBadge } from "@/components/customer/feedback";
import { TableSkeleton } from "@/components/ui/skeletons";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import { syncAfterAdminMasterDataMutation } from "@/lib/resource-sync";
import {
  createAdminRecyclingCenter,
  deleteAdminRecyclingCenter,
  listAdminRecyclingCenters,
  setAdminRecyclingCenterStatus,
  updateAdminRecyclingCenter,
  type AdminRecyclingCenter,
  type RecyclingCenterListData,
} from "@/lib/admin-api";

type StatusFilter = "all" | "active" | "inactive";

const emptyForm = { name: "", address: "", description: "", isActive: true };

export default function AdminRecyclingCentersPage() {
  const { call, session, isAdmin } = useAdminApi();
  const confirm = useConfirm();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async (): Promise<RecyclingCenterListData> => {
    return listAdminRecyclingCenters(call, {
      page,
      limit,
      search: search || undefined,
      status: status === "all" ? undefined : status,
    });
  }, [call, page, limit, search, status]);

  const { state, refetch } = useCustomerResource<RecyclingCenterListData>(
    `admin-recycling-centers:${session?.user?.id ?? "anon"}:${page}:${limit}:${search}:${status}`,
    load,
    isAdmin,
    true,
  );
  const data = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const loadError = state.status === "error" ? state.error ?? "" : "";

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const startEdit = (center: AdminRecyclingCenter) => {
    setEditingId(center.id);
    setForm({
      name: center.name,
      address: center.address ?? "",
      description: center.description ?? "",
      isActive: center.isActive,
    });
    setMessage("");
    setError("");
  };

  const reset = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy("save");
    setError("");
    setMessage("");
    try {
      const payload = {
        name: form.name.trim(),
        address: form.address.trim() || undefined,
        description: form.description.trim() || undefined,
        isActive: form.isActive,
      };
      if (editingId) {
        await updateAdminRecyclingCenter(call, editingId, payload);
        setMessage("Recycling center updated.");
      } else {
        await createAdminRecyclingCenter(call, payload);
        setMessage("Recycling center created.");
      }
      reset();
      await refetch();
    } catch (err) {
      setError(getApiMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const toggleStatus = async (center: AdminRecyclingCenter) => {
    if (busy) return;
    const ok = await confirm({ title: `${center.isActive ? "Deactivate" : "Activate"} recycling center?`, description: `This will ${center.isActive ? "deactivate" : "activate"} "${center.name}".`, confirmLabel: center.isActive ? "Deactivate" : "Activate", tone: center.isActive ? "warning" : "default" });
    if (!ok) return;
    setBusy(center.id);
    setError("");
    setMessage("");
    try {
      await setAdminRecyclingCenterStatus(call, center.id, !center.isActive);
      await refetch();
      setMessage(`Recycling center ${center.isActive ? "deactivated" : "activated"}.`);
    } catch (err) {
      setError(getApiMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (center: AdminRecyclingCenter) => {
    if (busy) return;
    const ok = await confirm({ title: "Delete recycling center?", description: `"${center.name}" will be permanently deleted. If processed requests reference it, deletion is blocked; deactivate it instead.`, confirmLabel: "Delete", cancelLabel: "Cancel", tone: "danger" });
    if (!ok) return;
    setBusy(center.id);
    setError("");
    setMessage("");
    try {
      await deleteAdminRecyclingCenter(call, center.id);
      await refetch();
      setMessage("Recycling center deleted.");
    } catch (err) {
      setError(getApiMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AdminShell title="Recycling centers" description="Manage the recycling centers operators can select when processing collected waste.">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section className="eco-card min-w-0 p-6">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">{editingId ? "Edit recycling center" : "Create recycling center"}</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Only active recycling centers are selectable during processing.</p>
          {message && <p className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>}
          {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="rc-name" className="mb-1 block text-sm font-medium text-gray-700">Name</label>
              <input id="rc-name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required minLength={2} maxLength={120}
                className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" />
            </div>
            <div>
              <label htmlFor="rc-address" className="mb-1 block text-sm font-medium text-gray-700">Address (optional)</label>
              <input id="rc-address" value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} maxLength={200}
                className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" />
            </div>
            <div>
              <label htmlFor="rc-desc" className="mb-1 block text-sm font-medium text-gray-700">Description (optional)</label>
              <textarea id="rc-desc" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} maxLength={500} rows={3}
                className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" />
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))} className="h-4 w-4 rounded border-gray-300" />
              Active
            </label>
            <div className="flex gap-3">
              <button type="submit" disabled={busy === "save"} className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-60">
                {busy === "save" ? "Saving..." : editingId ? "Update recycling center" : "Create recycling center"}
              </button>
              {editingId && <button type="button" onClick={reset} className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Cancel</button>}
            </div>
          </form>
        </section>

        <section className="min-w-0">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <form onSubmit={onSearch} className="flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:items-end">
              <div className="min-w-0 sm:flex-1">
                <label htmlFor="rc-search" className="mb-1 block text-sm font-medium text-gray-700">Search</label>
                <input id="rc-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" placeholder="Recycling center name" />
              </div>
              <button type="submit" className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] sm:w-auto">Search</button>
            </form>
            <div>
              <label htmlFor="rc-status" className="mb-1 block text-sm font-medium text-gray-700">Status</label>
              <select id="rc-status" value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1); }}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] sm:w-auto">
                <option value="all">All</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {loadError ? (
            <ErrorState message={loadError} onRetry={() => void refetch()} />
          ) : loading ? (
            <TableSkeleton rows={8} columns={5} label="Loading recycling centers" />
          ) : !data || data.recyclingCenters.length === 0 ? (
            <EmptyState title="No recycling centers found" description="Create a recycling center or adjust filters." />
          ) : (
            <div className="eco-card min-w-0 overflow-x-auto overflow-y-hidden">
              <table className="min-w-full divide-y divide-[var(--border)] text-sm">
                <thead className="bg-[var(--surface-muted)] text-left text-[var(--muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Name</th>
                    <th className="px-4 py-3 font-semibold">Address</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Description</th>
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {data.recyclingCenters.map((center) => (
                    <tr key={center.id}>
                      <td className="px-4 py-3 font-medium text-[var(--foreground)]">{center.name}</td>
                      <td className="px-4 py-3 text-gray-700">{center.address || "-"}</td>
                      <td className="px-4 py-3"><StatusBadge label={center.isActive ? "Active" : "Inactive"} tone={center.isActive ? "bg-[#e7f3ec] text-[#1f7a55]" : "bg-gray-100 text-[var(--muted)]"} /></td>
                      <td className="px-4 py-3 text-[var(--muted)]">{center.description || "-"}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={() => startEdit(center)} className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Edit</button>
                          <button type="button" disabled={busy === center.id} onClick={() => void toggleStatus(center)} className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-60">{center.isActive ? "Deactivate" : "Activate"}</button>
                          <button type="button" disabled={busy === center.id} onClick={() => void remove(center)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <PaginationBar page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} limit={limit} onPageChange={(p)=>setPage(p)} onLimitChange={(n)=>{setLimit(n); setPage(1);}} itemLabel="recycling centers" />
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
