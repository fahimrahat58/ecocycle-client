"use client";

import { useCallback, useState } from "react";
import { PaginationBar } from "@/components/ui/pagination-bar";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, FieldError, StatusBadge } from "@/components/customer/feedback";
import { TableSkeleton } from "@/components/ui/skeletons";
import { useToast } from "@/components/ui/toast";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiFieldErrors, getApiMessage } from "@/lib/api";
import { syncAfterAdminMasterDataMutation } from "@/lib/resource-sync";
import {
  createAdminServiceArea,
  deleteAdminServiceArea,
  listAdminServiceAreas,
  setAdminServiceAreaStatus,
  updateAdminServiceArea,
  type AdminServiceArea,
  type ServiceAreaListData,
} from "@/lib/admin-api";

type StatusFilter = "all" | "active" | "inactive";
type FormField = "name" | "cityOrDistrict" | "description";
type FormErrors = Partial<Record<FormField, string>>;

const emptyForm = { name: "", cityOrDistrict: "", description: "", isActive: true };
const SERVICE_AREA_FIELDS: FormField[] = ["name", "cityOrDistrict", "description"];

// Mirrors the backend service-area validation schema (name 2-100, city <= 100, description <= 500).
function validateServiceArea(values: typeof emptyForm): FormErrors {
  const errors: FormErrors = {};
  const name = values.name.trim();
  const city = values.cityOrDistrict.trim();
  const description = values.description.trim();
  if (name.length < 2 || name.length > 100) errors.name = "Name must be between 2 and 100 characters.";
  if (city.length > 100) errors.cityOrDistrict = "City or district must be 100 characters or fewer.";
  if (description.length > 500) errors.description = "Description must be 500 characters or fewer.";
  return errors;
}

export default function AdminServiceAreasPage() {
  const { call, session, isAdmin } = useAdminApi();
  const toast = useToast();
  const confirm = useConfirm();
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

  const load = useCallback(async (): Promise<ServiceAreaListData> => {
    return listAdminServiceAreas(call, {
      page,
      limit,
      search: search || undefined,
      status: status === "all" ? undefined : status,
    });
  }, [call, page, limit, search, status]);

  const { state, refetch } = useCustomerResource<ServiceAreaListData>(
    `admin-service-areas:${session?.user?.id ?? "anon"}:${page}:${limit}:${search}:${status}`,
    load,
    isAdmin,
  );
  const data = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const loadError = state.status === "error" ? state.error ?? "" : "";

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const startEdit = (area: AdminServiceArea) => {
    setEditingId(area.id);
    setForm({
      name: area.name,
      cityOrDistrict: area.cityOrDistrict ?? "",
      description: area.description ?? "",
      isActive: area.isActive,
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
    const nextErrors = validateServiceArea(form);
    setFormErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setBusy("save");
    try {
      const payload = {
        name: form.name.trim(),
        cityOrDistrict: form.cityOrDistrict.trim() || undefined,
        description: form.description.trim() || undefined,
        isActive: form.isActive,
      };
      const msg = editingId ? "Service area updated." : "Service area created.";
      if (editingId) {
        await updateAdminServiceArea(call, editingId, payload);
        setMessage(msg);
      } else {
        await createAdminServiceArea(call, payload);
        setMessage(msg);
      }
      reset();
      syncAfterAdminMasterDataMutation("service-area");
      await refetch();
      toast.success(msg);
    } catch (err) {
      const fieldErrors = getApiFieldErrors(err);
      const mapped: FormErrors = {};
      for (const field of SERVICE_AREA_FIELDS) {
        if (fieldErrors[field]) mapped[field] = fieldErrors[field];
      }
      if (Object.keys(mapped).length > 0) setFormErrors(mapped);
      setError(getApiMessage(err));
      toast.error("Service area save failed", getApiMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const toggleStatus = async (area: AdminServiceArea) => {
    if (busy) return;
    const ok = await confirm({ title: `${area.isActive ? "Deactivate" : "Activate"} service area?`, description: `This will ${area.isActive ? "deactivate" : "activate"} "${area.name}". ${area.isActive ? "Inactive areas cannot be selected for new requests." : "It will become available for new requests."}`, confirmLabel: area.isActive ? "Deactivate" : "Activate", tone: area.isActive ? "warning" : "default" });
    if (!ok) return;
    setBusy(area.id);
    setError("");
    setMessage("");
    try {
      await setAdminServiceAreaStatus(call, area.id, !area.isActive);
      syncAfterAdminMasterDataMutation("service-area");
      await refetch();
      setMessage(`Service area ${area.isActive ? "deactivated" : "activated"}.`);
      toast.success(`Service area ${area.isActive ? "deactivated" : "activated"}.`);
    } catch (err) {
      setError(getApiMessage(err));
      toast.error("Service area status update failed", getApiMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (area: AdminServiceArea) => {
    if (busy) return;
    const ok = await confirm({ title: "Delete service area?", description: `"${area.name}" will be permanently deleted. If existing requests reference it, deletion is blocked and you should deactivate it instead.`, confirmLabel: "Delete", cancelLabel: "Cancel", tone: "danger" });
    if (!ok) return;
    setBusy(area.id);
    setError("");
    setMessage("");
    try {
      await deleteAdminServiceArea(call, area.id);
      syncAfterAdminMasterDataMutation("service-area");
      await refetch();
      setMessage("Service area deleted.");
      toast.success("Service area deleted.");
    } catch (err) {
      setError(getApiMessage(err));
      toast.error("Service area delete failed", getApiMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AdminShell title="Service areas" description="Manage active service areas available for collection operations.">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section className="eco-card min-w-0 p-6">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">{editingId ? "Edit service area" : "Create service area"}</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Public users can only see active service areas.</p>
          {message && <p role="status" className="mt-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{message}</p>}
          {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
            <div>
              <label htmlFor="sa-name" className="mb-1 block text-sm font-medium text-gray-700">Name</label>
              <input id="sa-name" value={form.name} onChange={(e) => onFieldChange("name", e.target.value)} required minLength={2} maxLength={100}
                aria-invalid={Boolean(formErrors.name)}
                aria-describedby={formErrors.name ? "sa-name-error" : undefined}
                className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${formErrors.name ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
              <FieldError id="sa-name-error" message={formErrors.name} />
            </div>
            <div>
              <label htmlFor="sa-city" className="mb-1 block text-sm font-medium text-gray-700">City or district (optional)</label>
              <input id="sa-city" value={form.cityOrDistrict} onChange={(e) => onFieldChange("cityOrDistrict", e.target.value)} maxLength={100}
                aria-invalid={Boolean(formErrors.cityOrDistrict)}
                aria-describedby={formErrors.cityOrDistrict ? "sa-city-error" : undefined}
                className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${formErrors.cityOrDistrict ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
              <FieldError id="sa-city-error" message={formErrors.cityOrDistrict} />
            </div>
            <div>
              <label htmlFor="sa-desc" className="mb-1 block text-sm font-medium text-gray-700">Description (optional)</label>
              <textarea id="sa-desc" value={form.description} onChange={(e) => onFieldChange("description", e.target.value)} maxLength={500} rows={3}
                aria-invalid={Boolean(formErrors.description)}
                aria-describedby={formErrors.description ? "sa-desc-error" : undefined}
                className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${formErrors.description ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
              <FieldError id="sa-desc-error" message={formErrors.description} />
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))} className="h-4 w-4 rounded border-gray-300" />
              Active
            </label>
            <div className="flex gap-3">
              <button type="submit" disabled={busy === "save"} className="rounded-lg bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-60">
                {busy === "save" ? "Saving..." : editingId ? "Update service area" : "Create service area"}
              </button>
              {editingId && <button type="button" onClick={reset} className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Cancel</button>}
            </div>
          </form>
        </section>

        <section className="min-w-0">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <form onSubmit={onSearch} className="flex w-full min-w-0 flex-col gap-2 sm:flex-row sm:items-end">
              <div className="min-w-0 sm:flex-1">
                <label htmlFor="sa-search" className="mb-1 block text-sm font-medium text-gray-700">Search</label>
                <input id="sa-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
                  className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" placeholder="Service area name" />
              </div>
              <button type="submit" className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] sm:w-auto">Search</button>
            </form>
            <div>
              <label htmlFor="sa-status" className="mb-1 block text-sm font-medium text-gray-700">Status</label>
              <select id="sa-status" value={status} onChange={(e) => { setStatus(e.target.value as StatusFilter); setPage(1); }}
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
            <TableSkeleton rows={8} columns={5} label="Loading service areas" />
          ) : !data || data.serviceAreas.length === 0 ? (
            <EmptyState title="No service areas found" description="Create a service area or adjust filters." />
          ) : (
            <div className="eco-card min-w-0 overflow-x-auto overflow-y-hidden">
              <table className="min-w-full divide-y divide-[var(--border)] text-sm">
                <thead className="bg-[var(--surface-muted)] text-left text-[var(--muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Name</th>
                    <th className="px-4 py-3 font-semibold">City/District</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Description</th>
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {data.serviceAreas.map((area) => (
                    <tr key={area.id}>
                      <td className="px-4 py-3 font-medium text-[var(--foreground)]">{area.name}</td>
                      <td className="px-4 py-3 text-gray-700">{area.cityOrDistrict || "-"}</td>
                      <td className="px-4 py-3"><StatusBadge label={area.isActive ? "Active" : "Inactive"} tone={area.isActive ? "bg-[#e7f3ec] text-[#1f7a55]" : "bg-gray-100 text-[var(--muted)]"} /></td>
                      <td className="px-4 py-3 text-[var(--muted)]">{area.description || "-"}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={() => startEdit(area)} className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Edit</button>
                          <button type="button" disabled={busy === area.id} onClick={() => void toggleStatus(area)} className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-60">{area.isActive ? "Deactivate" : "Activate"}</button>
                          <button type="button" disabled={busy === area.id} onClick={() => void remove(area)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <PaginationBar page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} limit={limit} onPageChange={(p)=>setPage(p)} onLimitChange={(n)=>{setLimit(n); setPage(1);}} itemLabel="service areas" />
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
