"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/customer/feedback";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  createAdminOperator,
  deleteAdminOperator,
  listAdminOperators,
  setAdminOperatorActive,
  updateAdminOperator,
  type AdminOperator,
  type OperatorListData,
} from "@/lib/admin-api";

const emptyCreate = { name: "", email: "", password: "", phoneNumber: "" };

export default function AdminOperatorsPage() {
  const { call, session, isAdmin } = useAdminApi();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [createForm, setCreateForm] = useState(emptyCreate);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", email: "", phoneNumber: "" });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const load = useCallback(
    async (): Promise<OperatorListData> => listAdminOperators(call, { page, limit: 10, search: search || undefined }),
    [call, page, search],
  );

  const { state, refetch } = useCustomerResource<OperatorListData>(
    `admin-operators:${session?.user?.id ?? "anon"}:${page}:${search}`,
    load,
    isAdmin,
  );
  const data = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const startEdit = (op: AdminOperator) => {
    setEditingId(op.id);
    setEditForm({ name: op.name, email: op.email, phoneNumber: op.phoneNumber ?? "" });
    setActionError("");
    setMessage("");
  };

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    setActionError("");
    setMessage("");
    try {
      await createAdminOperator(call, {
        name: createForm.name.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        ...(createForm.phoneNumber.trim() ? { phoneNumber: createForm.phoneNumber.trim() } : {}),
      });
      setCreateForm(emptyCreate);
      setPage(1);
      setMessage("Operator created successfully.");
      await refetch();
    } catch (err) {
      setActionError(getApiMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || busyId) return;
    setBusyId(editingId);
    setActionError("");
    setMessage("");
    try {
      await updateAdminOperator(call, editingId, {
        name: editForm.name.trim(),
        email: editForm.email.trim(),
        phoneNumber: editForm.phoneNumber.trim() ? editForm.phoneNumber.trim() : null,
      });
      setEditingId(null);
      setMessage("Operator updated successfully.");
      await refetch();
    } catch (err) {
      setActionError(getApiMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const toggleActive = async (op: AdminOperator) => {
    if (busyId) return;
    const nextActive = !op.isActive;
    if (!window.confirm(`${nextActive ? "Activate" : "Deactivate"} operator "${op.name}"?`)) return;
    setBusyId(op.id);
    setActionError("");
    setMessage("");
    try {
      await setAdminOperatorActive(call, op.id, nextActive);
      setMessage(nextActive ? "Operator activated successfully." : "Operator deactivated successfully.");
      await refetch();
    } catch (err) {
      setActionError(getApiMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const removeOperator = async (op: AdminOperator) => {
    if (busyId) return;
    if (!window.confirm(`Delete operator "${op.name}"? If they have assignment history, they will be deactivated instead of hard-deleted.`)) return;
    setBusyId(op.id);
    setActionError("");
    setMessage("");
    try {
      const result = await deleteAdminOperator(call, op.id);
      setMessage(result.action === "deleted" ? "Operator deleted successfully." : "Operator has assignment history and was deactivated instead of deleted.");
      await refetch();
    } catch (err) {
      setActionError(getApiMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell title="Operators" description="Create, update, activate/deactivate, and safely remove operator accounts.">
      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <form onSubmit={onSearch} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="op-search" className="mb-1 block text-sm font-medium text-gray-700">Search by name</label>
            <input id="op-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" placeholder="Operator name" />
          </div>
          <button type="submit" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Search</button>
        </form>
        {data && !loading && !error && <p className="text-sm text-[var(--muted)]">{data.pagination.total} operator{data.pagination.total === 1 ? "" : "s"} - Page {data.pagination.page} of {data.pagination.totalPages}</p>}
      </div>

      <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-900">
        <p className="font-semibold">Assignment and safety</p>
        <p className="mt-1">Assign/reassign operators from <Link href="/admin/dashboard/requests" className="font-semibold underline">Collection requests</Link>. Operators with assignment history are deactivated instead of hard-deleted to preserve request records.</p>
      </div>

      {message && <p className="mb-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>}
      {actionError && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{actionError}</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <section className="eco-card p-6">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">{editingId ? "Edit operator" : "Create operator"}</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">New operators can sign in with the email/password you set here.</p>
          {editingId ? (
            <form onSubmit={submitEdit} className="mt-5 space-y-4">
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Name</label><input value={editForm.name} onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))} required minLength={2} maxLength={100} className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" /></div>
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Email</label><input type="email" value={editForm.email} onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))} required className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" /></div>
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Phone (optional)</label><input value={editForm.phoneNumber} onChange={(e) => setEditForm((p) => ({ ...p, phoneNumber: e.target.value }))} maxLength={30} className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" /></div>
              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={busyId === editingId} className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-dark)] disabled:opacity-60">{busyId === editingId ? "Saving..." : "Save changes"}</button>
                <button type="button" onClick={() => setEditingId(null)} className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Cancel</button>
              </div>
            </form>
          ) : (
            <form onSubmit={submitCreate} className="mt-5 space-y-4">
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Name</label><input value={createForm.name} onChange={(e) => setCreateForm((p) => ({ ...p, name: e.target.value }))} required minLength={2} maxLength={100} className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" /></div>
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Email</label><input type="email" value={createForm.email} onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))} required className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" /></div>
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Password</label><input type="password" value={createForm.password} onChange={(e) => setCreateForm((p) => ({ ...p, password: e.target.value }))} required minLength={8} className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" /></div>
              <div><label className="mb-1 block text-sm font-medium text-gray-700">Phone (optional)</label><input value={createForm.phoneNumber} onChange={(e) => setCreateForm((p) => ({ ...p, phoneNumber: e.target.value }))} maxLength={30} className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" /></div>
              <button type="submit" disabled={creating} className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-dark)] disabled:opacity-60">{creating ? "Creating..." : "Create operator"}</button>
            </form>
          )}
        </section>

        <section>
          {error ? (
            <ErrorState message={error} onRetry={() => void refetch()} />
          ) : loading ? (
            <div role="status" className="space-y-4"><LoadingState label="Loading operators..." /><LoadingState label="Loading operators..." /></div>
          ) : !data || data.operators.length === 0 ? (
            <EmptyState title="No operators found" description="No operators match the current search." />
          ) : (
            <>
              <div className="overflow-x-auto eco-card overflow-hidden">
                <table className="min-w-full divide-y divide-[var(--border)] text-sm">
                  <thead className="bg-[var(--surface-muted)] text-left text-[var(--muted)]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Name</th>
                      <th className="px-4 py-3 font-semibold">Email</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {data.operators.map((op) => (
                      <tr key={op.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[var(--foreground)]">{op.name}</p>
                          <p className="font-mono text-xs text-[var(--muted)]">{op.id}</p>
                        </td>
                        <td className="px-4 py-3 text-gray-700">{op.email}{op.phoneNumber ? <div className="text-xs text-[var(--muted)]">{op.phoneNumber}</div> : null}</td>
                        <td className="px-4 py-3"><StatusBadge label={op.isActive === false ? "Inactive" : "Active"} tone={op.isActive === false ? "bg-gray-100 text-[var(--muted)]" : "bg-[#e7f3ec] text-[#1f7a55]"} /></td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => startEdit(op)} className="rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Edit</button>
                            <button type="button" disabled={busyId === op.id} onClick={() => void toggleActive(op)} className="rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-60">{op.isActive === false ? "Activate" : "Deactivate"}</button>
                            <button type="button" disabled={busyId === op.id} onClick={() => void removeOperator(op)} className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60">Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(data.pagination.hasPrevious || data.pagination.hasNext) && (
                <nav aria-label="Operator pagination" className="mt-6 flex items-center justify-center gap-4">
                  <button type="button" onClick={() => setPage((c) => Math.max(1, c - 1))} disabled={!data.pagination.hasPrevious}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
                  <span className="text-sm text-[var(--muted)]">{data.pagination.page} / {data.pagination.totalPages}</span>
                  <button type="button" onClick={() => setPage((c) => c + 1)} disabled={!data.pagination.hasNext}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50">Next</button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
