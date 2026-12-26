"use client";

import { useCallback, useState } from "react";
import { PaginationBar } from "@/components/ui/pagination-bar";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, FieldError, StatusBadge } from "@/components/customer/feedback";
import { TableSkeleton } from "@/components/ui/skeletons";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiFieldErrors, getApiMessage } from "@/lib/api";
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
type FormField = "name" | "address" | "description";
type FormErrors = Partial<Record<FormField, string>>;

const emptyForm = { name: "", address: "", description: "", isActive: true };
const CENTER_FIELDS: FormField[] = ["name", "address", "description"];

// Mirrors the backend recycling-center validation schema (name 2-200, address <= 200, description <= 500).
function validateRecyclingCenter(values: typeof emptyForm): FormErrors {
  const errors: FormErrors = {};
  const name = values.name.trim();
  const address = values.address.trim();
  const description = values.description.trim();
  if (name.length < 2 || name.length > 200) errors.name = "Name must be between 2 and 200 characters.";
  if (address.length > 200) errors.address = "Address must be 200 characters or fewer.";
  if (description.length > 500) errors.description = "Description must be 500 characters or fewer.";
  return errors;
}

export default function AdminRecyclingCentersPage() {
  const { call, session, isAdmin } = useAdminApi();
  const confirm = useConfirm();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [form, setForm] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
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
    setFormErrors({});
    setMessage("");
    setError("");
  };

  const reset = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormErrors({});
  };

  const onFieldChange = (field: FormField, value: string) => {
    setForm((p) => ({ ...p, [field]: value }));
    setFormErrors((p) => ({ ...p, [field]: undefined }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError("");
    setMessage("");
    const nextErrors = validateRecyclingCenter(form);
    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setBusy("save");
    try {
      const payload = {
        name: form.name.trim(),
        address: form.address.trim() || undefined,
        description: form.description.trim() || undefined,
        isActive: form.isActive,
      };
      const msg = editingId ? "Recycling center updated." : "Recycling center created.";
      if (editingId) {
        await updateAdminRecyclingCenter(call, editingId, payload);
      } else {
        await createAdminRecyclingCenter(call, payload);
      }
      reset();
      syncAfterAdminMasterDataMutation("recycling-center");
      await refetch();
      setMessage(msg);
      toast.success(msg);
    } catch (err) {
      const fieldErrors = getApiFieldErrors(err);
      const mapped: FormErrors = {};
      for (const field of CENTER_FIELDS) {
        if (fieldErrors[field]) mapped[field] = fieldErrors[field];
      }
      if (Object.keys(mapped).length > 0) setFormErrors(mapped);
      const msg = getApiMessage(err);
      setError(msg);
      toast.error("Recycling center save failed", msg);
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
      syncAfterAdminMasterDataMutation("recycling-center");
      await refetch();
      const msg = `Recycling center ${center.isActive ? "deactivated" : "activated"}.`;
      setMessage(msg);
      toast.success(msg);
    } catch (err) {
      const msg = getApiMessage(err);
      setError(msg);
      toast.error("Recycling center status update failed", msg);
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
      syncAfterAdminMasterDataMutation("recycling-center");
      await refetch();
      setMessage("Recycling center deleted.");
      toast.success("Recycling center deleted.");
    } catch (err) {
      const msg = getApiMessage(err);
      setError(msg);
      toast.error("Recycling center delete failed", msg);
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
          {message && <p role="status" className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{message}</p>}
          {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
            <div>
              <label htmlFor="rc-name" className="mb-1 block text-sm font-medium text-gray-700">Name</label>
              <input id="rc-name" value={form.name} onChange={(e) => onFieldChange("name", e.target.value)} required minLength={2} maxLength={200}
                aria-invalid={Boolean(formErrors.name)}
                aria-describedby={formErrors.name ? "rc-name-error" : undefined}
                className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${formErrors.name ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
              <FieldError id="rc-name-error" message={formErrors.name} />
            </div>
            <div>
              <label htmlFor="rc-address" className="mb-1 block text-sm font-medium text-gray-700">Address (optional)</label>
              <input id="rc-address" value={form.address} onChange={(e) => onFieldChange("address", e.target.value)} maxLength={200}
                aria-invalid={Boolean(formErrors.address)}
                aria-describedby={formErrors.address ? "rc-address-error" : undefined}
                className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${formErrors.address ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
              <FieldError id="rc-address-error" message={formErrors.address} />
            </div>
            <div>
              <label htmlFor="rc-desc" className="mb-1 block text-sm font-medium text-gray-700">Description (optional)</label>
              <textarea id="rc-desc" value={form.description} onChange={(e) => onFieldChange("description", e.target.value)} maxLength={500} rows={3}
                aria-invalid={Boolean(formErrors.description)}
                aria-describedby={formErrors.description ? "rc-desc-error" : undefined}
                className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${formErrors.description ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
              <FieldError id="rc-desc-error" message={formErrors.description} />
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
