"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MOTION_EASE } from "@/components/motion/app-motion";
import { PaginationBar } from "@/components/ui/pagination-bar";
import AdminShell from "@/components/admin/admin-shell";
import { EmptyState, ErrorState, FieldError, StatusBadge } from "@/components/customer/feedback";
import { TableSkeleton } from "@/components/ui/skeletons";
import { useToast } from "@/components/ui/toast";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { getApiFieldErrors, getApiMessage } from "@/lib/api";
import { syncAfterAdminMasterDataMutation } from "@/lib/resource-sync";
import {
  createAdminOperator,
  deleteAdminOperator,
  getAdminOperator,
  listAdminOperatorAssignments,
  listAdminOperators,
  setAdminOperatorActive,
  updateAdminOperator,
  type AdminCollectionRequest,
  type AdminOperator,
  type AdminOperatorDetail,
  type AdminOperatorListParams,
  type OperatorListData,
} from "@/lib/admin-api";
import {
  collectionStatusTone,
  formatAmount,
  formatCollectionStatus,
  formatDate,
  formatPaymentStatus,
  formatRequestNumber,
  paymentStatusTone,
} from "@/lib/request-display";

const emptyCreate = { name: "", email: "", password: "", phoneNumber: "" };
type CreateField = keyof typeof emptyCreate;
const OPERATOR_CREATE_FIELDS = ["name", "email", "password", "phoneNumber"] as const;
type EditField = "name" | "email" | "phoneNumber";
type EditErrors = Partial<Record<EditField, string>>;
const OPERATOR_EDIT_FIELDS: EditField[] = ["name", "email", "phoneNumber"];
const ASSIGNMENTS_PAGE_SIZE = 5;

function validateCreateOperator(values: typeof emptyCreate): Partial<Record<CreateField, string>> {
  const errors: Partial<Record<CreateField, string>> = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const phone = values.phoneNumber.trim();
  if (name.length < 2 || name.length > 100) errors.name = "Name must be between 2 and 100 characters.";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  if (values.password.length < 8 || values.password.length > 128) errors.password = "Password must be between 8 and 128 characters.";
  if (phone && (phone.length < 5 || phone.length > 30)) errors.phoneNumber = "Phone number must be between 5 and 30 characters.";
  return errors;
}

// Mirrors the backend operator update schema (name 2-100, email <= 254, phone optional 5-30).
function validateEditOperator(values: { name: string; email: string; phoneNumber: string }): EditErrors {
  const errors: EditErrors = {};
  const name = values.name.trim();
  const email = values.email.trim();
  const phone = values.phoneNumber.trim();
  if (name.length < 2 || name.length > 100) errors.name = "Name must be between 2 and 100 characters.";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  if (phone && (phone.length < 5 || phone.length > 30)) errors.phoneNumber = "Phone number must be between 5 and 30 characters.";
  return errors;
}

interface OperatorDetailsState {
  detail: AdminOperatorDetail | null;
  assignments: AdminCollectionRequest[];
  pagination: { page: number; totalPages: number; total: number; hasPrevious: boolean; hasNext: boolean } | null;
  loading: boolean;
  error: string;
}

const initialDetailsState: OperatorDetailsState = {
  detail: null,
  assignments: [],
  pagination: null,
  loading: false,
  error: "",
};

export default function AdminOperatorsPage() {
  const { call, session, isAdmin } = useAdminApi();
  const toast = useToast();
  const confirm = useConfirm();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<NonNullable<AdminOperatorListParams["sort"]>>("newest");
  const [activeFilter, setActiveFilter] = useState<"all" | "active" | "inactive">("all");
  const [createForm, setCreateForm] = useState(emptyCreate);
  const [createErrors, setCreateErrors] = useState<Partial<Record<CreateField, string>>>({});
  const onCreateChange = (field: CreateField, value: string) => {
    setCreateForm((p) => ({ ...p, [field]: value }));
    setCreateErrors((p) => ({ ...p, [field]: undefined }));
  };
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", email: "", phoneNumber: "" });
  const [editErrors, setEditErrors] = useState<EditErrors>({});
  const onEditChange = (field: EditField, value: string) => {
    setEditForm((p) => ({ ...p, [field]: value }));
    setEditErrors((p) => ({ ...p, [field]: undefined }));
  };
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [selectedOperatorId, setSelectedOperatorId] = useState<string | null>(null);
  const [assignmentPage, setAssignmentPage] = useState(1);
  const [detailsState, setDetailsState] = useState<OperatorDetailsState>(initialDetailsState);

  const load = useCallback(
    async (): Promise<OperatorListData> =>
      listAdminOperators(call, {
        page,
        limit,
        search: search || undefined,
        sort,
        ...(activeFilter === "active"
          ? { active: "true" as const }
          : activeFilter === "inactive"
            ? { active: "false" as const }
            : {}),
      }),
    [call, page, limit, search, sort, activeFilter],
  );

  const { state, refetch } = useCustomerResource<OperatorListData>(
    `admin-operators:${session?.user?.id ?? "anon"}:${page}:${limit}:${search}:${sort}:${activeFilter}`,
    load,
    isAdmin,
  );
  const data = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  const loadDetails = useCallback(
    async (operatorId: string, assignPage: number) => {
      setDetailsState((prev) => ({ ...prev, loading: true, error: "" }));
      try {
        const [detail, assigned] = await Promise.all([
          getAdminOperator(call, operatorId),
          listAdminOperatorAssignments(call, operatorId, { page: assignPage, limit: ASSIGNMENTS_PAGE_SIZE }),
        ]);
        setDetailsState({
          detail,
          assignments: assigned.assignments,
          pagination: assigned.pagination,
          loading: false,
          error: "",
        });
      } catch (err) {
        const msg = getApiMessage(err);
        setDetailsState({ detail: null, assignments: [], pagination: null, loading: false, error: msg });
        toast.error("Could not load operator details", msg);
      }
    },
    [call, toast],
  );

  const openDetails = (op: AdminOperator) => {
    setSelectedOperatorId(op.id);
    setAssignmentPage(1);
    void loadDetails(op.id, 1);
  };

  const closeDetails = () => {
    setSelectedOperatorId(null);
    setDetailsState(initialDetailsState);
  };

  const changeAssignmentPage = (nextPage: number) => {
    if (!selectedOperatorId || nextPage < 1) return;
    setAssignmentPage(nextPage);
    void loadDetails(selectedOperatorId, nextPage);
  };

  const refreshOpenDetails = async (operatorId: string) => {
    if (selectedOperatorId === operatorId) {
      await loadDetails(operatorId, assignmentPage);
    }
  };

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const startEdit = (op: AdminOperator) => {
    setEditingId(op.id);
    setEditForm({ name: op.name, email: op.email, phoneNumber: op.phoneNumber ?? "" });
    setEditErrors({});
    setActionError("");
    setMessage("");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditErrors({});
  };

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    const nextErrors = validateCreateOperator(createForm);
    setCreateErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setCreating(true);
    setActionError("");
    setMessage("");
    try {
      await createAdminOperator(call, {
        name: createForm.name.trim(),
        email: createForm.email.trim().toLowerCase(),
        password: createForm.password,
        ...(createForm.phoneNumber.trim() ? { phoneNumber: createForm.phoneNumber.trim() } : {}),
      });
      setCreateForm(emptyCreate);
      setCreateErrors({});
      setPage(1);
      setMessage("Operator created successfully.");
      toast.success("Operator created successfully.");
      syncAfterAdminMasterDataMutation("operator");
      await refetch();
    } catch (err) {
      const fieldErrors = getApiFieldErrors(err);
      const mapped: Partial<Record<CreateField, string>> = {};
      for (const field of OPERATOR_CREATE_FIELDS) {
        if (fieldErrors[field]) mapped[field] = fieldErrors[field];
      }
      if (Object.keys(mapped).length > 0) setCreateErrors(mapped);
      const msg = getApiMessage(err);
      setActionError(msg);
      toast.error("Operator creation failed", msg);
    } finally {
      setCreating(false);
    }
  };

  const submitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || busyId) return;
    setActionError("");
    setMessage("");
    const nextErrors = validateEditOperator(editForm);
    setEditErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setBusyId(editingId);
    try {
      await updateAdminOperator(call, editingId, {
        name: editForm.name.trim(),
        email: editForm.email.trim(),
        phoneNumber: editForm.phoneNumber.trim() ? editForm.phoneNumber.trim() : null,
      });
      const updatedId = editingId;
      setEditingId(null);
      setEditErrors({});
      setMessage("Operator updated successfully.");
      toast.success("Operator updated successfully.");
      syncAfterAdminMasterDataMutation("operator");
      await refetch();
      await refreshOpenDetails(updatedId);
    } catch (err) {
      const fieldErrors = getApiFieldErrors(err);
      const mapped: EditErrors = {};
      for (const field of OPERATOR_EDIT_FIELDS) {
        if (fieldErrors[field]) mapped[field] = fieldErrors[field];
      }
      if (Object.keys(mapped).length > 0) setEditErrors(mapped);
      const msg = getApiMessage(err);
      setActionError(msg);
      toast.error("Operator update failed", msg);
    } finally {
      setBusyId(null);
    }
  };

  const toggleActive = async (op: AdminOperator) => {
    if (busyId) return;
    const nextActive = !op.isActive;
    const ok = await confirm({ title: `${nextActive ? "Activate" : "Deactivate"} operator?`, description: `${nextActive ? "Activate" : "Deactivate"} "${op.name}"? ${nextActive ? "They will be able to sign in and receive assignments." : "They will no longer be able to sign in or be assigned new requests."}`, confirmLabel: nextActive ? "Activate" : "Deactivate", tone: nextActive ? "default" : "warning" });
    if (!ok) return;
    setBusyId(op.id);
    setActionError("");
    setMessage("");
    try {
      await setAdminOperatorActive(call, op.id, nextActive);
      const msg = nextActive ? "Operator activated successfully." : "Operator deactivated successfully.";
      setMessage(msg);
      toast.success(msg);
      syncAfterAdminMasterDataMutation("operator");
      await refetch();
      await refreshOpenDetails(op.id);
    } catch (err) {
      const msg = getApiMessage(err);
      setActionError(msg);
      toast.error("Operator status update failed", msg);
    } finally {
      setBusyId(null);
    }
  };

  const removeOperator = async (op: AdminOperator) => {
    if (busyId) return;
    const ok = await confirm({ title: "Delete operator?", description: `Delete "${op.name}"? If they have assignment history, they will be deactivated instead of hard-deleted.`, confirmLabel: "Delete", cancelLabel: "Cancel", tone: "danger" });
    if (!ok) return;
    setBusyId(op.id);
    setActionError("");
    setMessage("");
    try {
      const result = await deleteAdminOperator(call, op.id);
      const msg = result.action === "deleted" ? "Operator deleted successfully." : "Operator has assignment history and was deactivated instead of deleted.";
      setMessage(msg);
      toast.success(msg);
      if (result.action === "deleted" && selectedOperatorId === op.id) closeDetails();
      syncAfterAdminMasterDataMutation("operator");
      await refetch();
      await refreshOpenDetails(op.id);
    } catch (err) {
      const msg = getApiMessage(err);
      setActionError(msg);
      toast.error("Operator delete failed", msg);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell title="Operators" description="Create, update, activate/deactivate, and safely remove operator accounts.">
      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <form onSubmit={onSearch} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="op-search" className="mb-1 block text-sm font-medium text-gray-700">Search by name</label>
            <input id="op-search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} maxLength={100}
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" placeholder="Operator name, email, or phone" />
          </div>
          <div className="sm:w-40">
            <label htmlFor="op-status" className="mb-1 block text-sm font-medium text-gray-700">Status</label>
            <select id="op-status" value={activeFilter} onChange={(e) => { setActiveFilter(e.target.value as "all" | "active" | "inactive"); setPage(1); }}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="sm:w-44">
            <label htmlFor="op-sort" className="mb-1 block text-sm font-medium text-gray-700">Sort by</label>
            <select id="op-sort" value={sort} onChange={(e) => { setSort(e.target.value as NonNullable<AdminOperatorListParams["sort"]>); setPage(1); }}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name_asc">Name A–Z</option>
              <option value="name_desc">Name Z–A</option>
              <option value="status_asc">Active first</option>
              <option value="status_desc">Inactive first</option>
            </select>
          </div>
          <button type="submit" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Search</button>
        </form>
        {data && !loading && !error && <p className="text-sm text-[var(--muted)]">{data.pagination.total} operator{data.pagination.total === 1 ? "" : "s"} total</p>}
      </div>

      <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-900">
        <p className="font-semibold">Assignment and safety</p>
        <p className="mt-1">Assign/reassign operators from <Link href="/admin/dashboard/requests" className="font-semibold underline">Collection requests</Link>. Operators with assignment history are deactivated instead of hard-deleted to preserve request records.</p>
      </div>

      {message && <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{message}</p>}
      {actionError && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{actionError}</p>}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <section className="eco-card min-w-0 p-6">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">{editingId ? "Edit operator" : "Create operator"}</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">New operators can sign in with the email/password you set here.</p>
          {editingId ? (
            <form onSubmit={submitEdit} className="mt-5 space-y-4" noValidate>
              <div>
                <label htmlFor="edit-op-name" className="mb-1 block text-sm font-medium text-gray-700">Name</label>
                <input id="edit-op-name" value={editForm.name} onChange={(e) => onEditChange("name", e.target.value)} required minLength={2} maxLength={100}
                  aria-invalid={Boolean(editErrors.name)}
                  aria-describedby={editErrors.name ? "edit-op-name-error" : undefined}
                  className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${editErrors.name ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
                <FieldError id="edit-op-name-error" message={editErrors.name} />
              </div>
              <div>
                <label htmlFor="edit-op-email" className="mb-1 block text-sm font-medium text-gray-700">Email</label>
                <input id="edit-op-email" type="email" value={editForm.email} onChange={(e) => onEditChange("email", e.target.value)} required maxLength={254}
                  aria-invalid={Boolean(editErrors.email)}
                  aria-describedby={editErrors.email ? "edit-op-email-error" : undefined}
                  className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${editErrors.email ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
                <FieldError id="edit-op-email-error" message={editErrors.email} />
              </div>
              <div>
                <label htmlFor="edit-op-phone" className="mb-1 block text-sm font-medium text-gray-700">Phone (optional)</label>
                <input id="edit-op-phone" value={editForm.phoneNumber} onChange={(e) => onEditChange("phoneNumber", e.target.value)} minLength={5} maxLength={30}
                  aria-invalid={Boolean(editErrors.phoneNumber)}
                  aria-describedby={editErrors.phoneNumber ? "edit-op-phone-error" : undefined}
                  className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${editErrors.phoneNumber ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
                <FieldError id="edit-op-phone-error" message={editErrors.phoneNumber} />
              </div>
              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={busyId === editingId} className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-dark)] disabled:opacity-60">{busyId === editingId ? "Saving..." : "Save changes"}</button>
                <button type="button" onClick={cancelEdit} disabled={busyId === editingId} className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-60">Cancel</button>
              </div>
            </form>
          ) : (
            <form onSubmit={submitCreate} className="mt-5 space-y-4" noValidate>
              <div>
                <label htmlFor="create-op-name" className="mb-1 block text-sm font-medium text-gray-700">Name</label>
                <input id="create-op-name" value={createForm.name} onChange={(e) => onCreateChange("name", e.target.value)} required minLength={2} maxLength={100} aria-invalid={Boolean(createErrors.name)}
                  aria-describedby={createErrors.name ? "create-op-name-error" : undefined}
                  className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${createErrors.name ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
                <FieldError id="create-op-name-error" message={createErrors.name} />
              </div>
              <div>
                <label htmlFor="create-op-email" className="mb-1 block text-sm font-medium text-gray-700">Email</label>
                <input id="create-op-email" type="email" value={createForm.email} onChange={(e) => onCreateChange("email", e.target.value)} required aria-invalid={Boolean(createErrors.email)}
                  aria-describedby={createErrors.email ? "create-op-email-error" : undefined}
                  className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${createErrors.email ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
                <FieldError id="create-op-email-error" message={createErrors.email} />
              </div>
              <div>
                <label htmlFor="create-op-password" className="mb-1 block text-sm font-medium text-gray-700">Password</label>
                <input id="create-op-password" type="password" value={createForm.password} onChange={(e) => onCreateChange("password", e.target.value)} required minLength={8} maxLength={128} aria-invalid={Boolean(createErrors.password)}
                  aria-describedby={createErrors.password ? "create-op-password-error" : undefined}
                  className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${createErrors.password ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
                <FieldError id="create-op-password-error" message={createErrors.password} />
              </div>
              <div>
                <label htmlFor="create-op-phone" className="mb-1 block text-sm font-medium text-gray-700">Phone (optional)</label>
                <input id="create-op-phone" value={createForm.phoneNumber} onChange={(e) => onCreateChange("phoneNumber", e.target.value)} minLength={5} maxLength={30} aria-invalid={Boolean(createErrors.phoneNumber)}
                  aria-describedby={createErrors.phoneNumber ? "create-op-phone-error" : undefined}
                  className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${createErrors.phoneNumber ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
                <FieldError id="create-op-phone-error" message={createErrors.phoneNumber} />
              </div>
              <button type="submit" disabled={creating} className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-dark)] disabled:opacity-60">{creating ? "Creating..." : "Create operator"}</button>
            </form>
          )}
        </section>

        <section className="min-w-0">
          {error ? (
            <ErrorState message={error} onRetry={() => void refetch()} />
          ) : loading ? (
            <TableSkeleton rows={8} columns={4} label="Loading operators" />
          ) : !data || data.operators.length === 0 ? (
            <EmptyState title="No operators found" description="No operators match the current search." />
          ) : (
            <>
              <div className="eco-card min-w-0 overflow-x-auto overflow-y-hidden">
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
                            <button type="button" onClick={() => openDetails(op)} className="rounded-md border border-[var(--primary)] px-2.5 py-1.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)]">Details</button>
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
              <PaginationBar page={data.pagination.page} totalPages={data.pagination.totalPages} total={data.pagination.total} limit={limit} onPageChange={(p)=>setPage(p)} onLimitChange={(n)=>{setLimit(n); setPage(1);}} itemLabel="operators" />
            </>
          )}
        </section>
      </div>

      <AnimatePresence>
        {selectedOperatorId && (
          <motion.div
            key="operator-details"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Operator details"
            onClick={(e) => { if (e.target === e.currentTarget) closeDetails(); }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: MOTION_EASE }}
          >
            <motion.div
              className="max-h-[calc(100dvh-2rem)] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.2, ease: MOTION_EASE }}
            >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
              <div>
                <h2 className="text-xl font-semibold text-[var(--foreground)]">
                  {detailsState.detail ? detailsState.detail.operator.name : "Operator details"}
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">Profile, collection statistics, and assigned collection requests.</p>
              </div>
              <button type="button" onClick={closeDetails} className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Close</button>
            </div>

            {detailsState.loading && !detailsState.detail ? (
              <div className="py-8 text-center text-sm text-[var(--muted)]" role="status">Loading operator details...</div>
            ) : detailsState.error ? (
              <div className="mt-6">
                <ErrorState message={detailsState.error} onRetry={() => void loadDetails(selectedOperatorId, assignmentPage)} />
              </div>
            ) : detailsState.detail ? (
              <div className="mt-6 space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">Email</p>
                    <p className="mt-1 break-all text-sm font-semibold text-[var(--foreground)]">{detailsState.detail.operator.email}</p>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">Phone</p>
                    <p className="mt-1 text-sm font-semibold text-[var(--foreground)]">{detailsState.detail.operator.phoneNumber || "Not provided"}</p>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">Account status</p>
                    <p className="mt-1">
                      <StatusBadge label={detailsState.detail.operator.isActive === false ? "Inactive" : "Active"} tone={detailsState.detail.operator.isActive === false ? "bg-gray-100 text-[var(--muted)]" : "bg-[#e7f3ec] text-[#1f7a55]"} />
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--surface-muted)] p-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">Joined</p>
                    <p className="mt-1 text-sm font-semibold text-[var(--foreground)]">{detailsState.detail.operator.createdAt ? formatDate(detailsState.detail.operator.createdAt) : "N/A"}</p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    { label: "Total assigned", value: detailsState.detail.stats.totalAssigned },
                    { label: "Active assignments", value: detailsState.detail.stats.activeAssignments },
                    { label: "Collected", value: detailsState.detail.stats.collectedAssignments },
                    { label: "Completed", value: detailsState.detail.stats.completedAssignments },
                  ].map((stat) => (
                    <div key={stat.label} className="rounded-2xl border border-[var(--border)] bg-white p-4">
                      <p className="text-xs font-medium text-[var(--muted)]">{stat.label}</p>
                      <p className="mt-2 text-2xl font-bold text-[var(--foreground)]">{stat.value}</p>
                    </div>
                  ))}
                </div>

                <section>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-[var(--foreground)]">Assigned collection requests ({detailsState.pagination?.total ?? 0})</h3>
                    {detailsState.loading && <span className="text-xs text-[var(--muted)]">Refreshing...</span>}
                  </div>
                  {detailsState.assignments.length === 0 ? (
                    <p className="rounded-xl bg-[var(--surface-muted)] px-4 py-6 text-center text-sm text-[var(--muted)]">No collection requests assigned to this operator yet.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
                      <table className="min-w-full divide-y divide-[var(--border)] text-sm">
                        <thead className="bg-[var(--surface-muted)] text-left text-xs text-[var(--muted)]">
                          <tr>
                            <th className="px-3 py-2.5 font-semibold">Request</th>
                            <th className="px-3 py-2.5 font-semibold">Customer</th>
                            <th className="px-3 py-2.5 font-semibold">Status</th>
                            <th className="px-3 py-2.5 font-semibold">Payment</th>
                            <th className="px-3 py-2.5 font-semibold">Fee</th>
                            <th className="px-3 py-2.5 font-semibold"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {detailsState.assignments.map((req) => (
                            <tr key={req.id}>
                              <td className="px-3 py-2.5 font-mono text-xs font-semibold">{formatRequestNumber(req.id)}</td>
                              <td className="px-3 py-2.5 text-gray-700">{req.customer?.name ?? "Unknown"}</td>
                              <td className="px-3 py-2.5"><StatusBadge label={formatCollectionStatus(req.collectionStatus)} tone={collectionStatusTone(req.collectionStatus)} /></td>
                              <td className="px-3 py-2.5"><StatusBadge label={formatPaymentStatus(req.paymentStatus)} tone={paymentStatusTone(req.paymentStatus)} /></td>
                              <td className="px-3 py-2.5 text-gray-700">{req.finalAmount != null ? formatAmount(req.finalAmount) : req.estimatedAmount != null ? formatAmount(req.estimatedAmount) : "—"}</td>
                              <td className="px-3 py-2.5"><Link href={`/admin/dashboard/requests/${req.id}`} className="text-xs font-semibold text-[var(--primary)] underline">View</Link></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {detailsState.pagination && (detailsState.pagination.hasPrevious || detailsState.pagination.hasNext) && (
                    <div className="mt-4 flex items-center justify-center gap-4">
                      <button type="button" disabled={!detailsState.pagination.hasPrevious || detailsState.loading} onClick={() => changeAssignmentPage(assignmentPage - 1)}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 disabled:opacity-50">Previous</button>
                      <span className="text-xs text-[var(--muted)]">{detailsState.pagination.page} / {detailsState.pagination.totalPages}</span>
                      <button type="button" disabled={!detailsState.pagination.hasNext || detailsState.loading} onClick={() => changeAssignmentPage(assignmentPage + 1)}
                        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 disabled:opacity-50">Next</button>
                    </div>
                  )}
                </section>
              </div>
            ) : null}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AdminShell>
  );
}


