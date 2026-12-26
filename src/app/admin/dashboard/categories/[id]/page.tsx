"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AdminShell from "@/components/admin/admin-shell";
import { ErrorState, FieldError, StatusBadge } from "@/components/customer/feedback";
import { CategoryEditorSkeleton } from "@/components/ui/skeletons";
import { useToast } from "@/components/ui/toast";
import { useAdminApi } from "@/hooks/use-admin-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { getAdminCategory, updateAdminCategory, setAdminCategoryStatus, deleteAdminCategory, type AdminCategory } from "@/lib/admin-api";
import { getApiFieldErrors, getApiMessage } from "@/lib/api";
import { syncAfterAdminMasterDataMutation } from "@/lib/resource-sync";
import { fileToBase64, uploadFile, validateImageFile } from "@/lib/upload-api";
import { formatDate } from "@/lib/request-display";

const FIELDS = ["name", "slug", "description", "acceptedWaste", "imageUrl", "pricePerUnit", "isActive"] as const;
type Field = (typeof FIELDS)[number];

function parseAcceptedWaste(value: string): string[] {
  return value.split(/\n|,/).map((s) => s.trim()).filter(Boolean);
}

function CategoryEditor({ category, onChanged }: { category: AdminCategory; onChanged: () => Promise<void> }) {
  const router = useRouter();
  const { call } = useAdminApi();
  const toast = useToast();
  const confirm = useConfirm();
  const [values, setValues] = useState({
    name: category.name,
    slug: category.slug,
    description: category.description,
    acceptedWaste: category.acceptedWaste.join("\n"),
    imageUrl: category.imageUrl,
    pricePerUnit: category.pricePerUnit == null ? '' : String(category.pricePerUnit),
    isActive: category.isActive,
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [busy, setBusy] = useState<"save" | "toggle" | "delete" | null>(null);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");

  const handleImageUpload = async (file: File | null) => {
    if (!file || uploading) return;
    setErrors((e) => ({ ...e, imageUrl: undefined }));
    setActionError("");
    const validationError = validateImageFile(file);
    if (validationError) {
      setErrors((e) => ({ ...e, imageUrl: validationError }));
      toast.error("Image upload failed", validationError);
      return;
    }
    // Local preview is shown immediately; the uploaded Cloudinary URL replaces it.
    setPreviewUrl(URL.createObjectURL(file));
    setUploading(true);
    try {
      const contentBase64 = await fileToBase64(file);
      const uploaded = await uploadFile(call, {
        fileName: file.name,
        mimeType: file.type,
        contentBase64,
      });
      setValues((v) => ({ ...v, imageUrl: uploaded.url }));
      toast.success("Image uploaded successfully.");
    } catch (err) {
      const message = getApiMessage(err, "Could not upload image.");
      setPreviewUrl("");
      setErrors((e) => ({ ...e, imageUrl: message }));
      toast.error("Image upload failed", message);
    } finally {
      setUploading(false);
    }
  };

  const onChange = (field: keyof typeof values, value: string | boolean) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setActionError("");
  };

  const validate = () => {
    const next: Partial<Record<Field, string>> = {};
    const name = values.name.trim();
    const slug = values.slug.trim();
    const description = values.description.trim();
    const acceptedWaste = parseAcceptedWaste(values.acceptedWaste);
    const imageUrl = values.imageUrl.trim();
    const price = values.pricePerUnit.trim();
    if (name.length < 2 || name.length > 100) next.name = "Name must be between 2 and 100 characters.";
    if (!/^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/.test(slug) || slug.length < 2 || slug.length > 120) next.slug = "Slug must be 2-120 chars and contain only letters, numbers, and single hyphens.";
    if (description.length < 10 || description.length > 1000) next.description = "Description must be between 10 and 1000 characters.";
    if (acceptedWaste.length < 1 || acceptedWaste.length > 50 || acceptedWaste.some((i) => i.length < 1 || i.length > 200)) next.acceptedWaste = "Provide 1-50 items; each item must be 1-200 characters.";
    if (!/^https?:\/\/\S+$/i.test(imageUrl) || imageUrl.length > 500) next.imageUrl = "Enter a valid http(s) image URL (max 500 chars).";
    if (price) { const n = Number(price); if (!Number.isFinite(n) || n < 0 || n > 1000000) next.pricePerUnit = "Price per unit must be a number between 0 and 1000000."; }
    return next;
  };

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || uploading) return;
    setActionError("");
    setActionSuccess("");
    const next = validate();
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }
    const ok = await confirm({ title: "Save changes?", description: "Your updates to this category will be saved.", confirmLabel: "Save changes", tone: "default" });
    if (!ok) return;
    setBusy("save");
    try {
      await updateAdminCategory(call, category.id, {
        name: values.name.trim(),
        slug: values.slug.trim().toLowerCase(),
        description: values.description.trim(),
        acceptedWaste: parseAcceptedWaste(values.acceptedWaste),
        imageUrl: values.imageUrl.trim(),
        pricePerUnit: values.pricePerUnit.trim() === '' ? null : Number(values.pricePerUnit),
        isActive: values.isActive,
      });
      await onChanged();
      setActionSuccess("Category updated successfully.");
      toast.success("Category updated successfully.");
    } catch (err) {
      const fieldErrors = getApiFieldErrors(err);
      const mapped: Partial<Record<Field, string>> = {};
      for (const f of FIELDS) {
        if (fieldErrors[f]) mapped[f] = fieldErrors[f];
      }
      if (Object.keys(mapped).length > 0) setErrors(mapped);
      setActionError(getApiMessage(err));
      toast.error("Category update failed", getApiMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const onToggle = async () => {
    if (busy) return;
    const nextActive = !category.isActive;
    const label = nextActive ? "activate" : "deactivate";
    const ok = await confirm({ title: `${nextActive ? "Activate" : "Deactivate"} category?`, description: `Are you sure you want to ${label} "${category.name}"?`, confirmLabel: nextActive ? "Activate" : "Deactivate", tone: nextActive ? "default" : "warning" });
    if (!ok) return;
    setBusy("toggle");
    setActionError("");
    setActionSuccess("");
    try {
      await setAdminCategoryStatus(call, category.id, nextActive);
      await onChanged();
      setActionSuccess(`Category ${nextActive ? "activated" : "deactivated"} successfully.`);
      toast.success(`Category ${nextActive ? "activated" : "deactivated"} successfully.`);
    } catch (err) {
      setActionError(getApiMessage(err));
      toast.error("Category status update failed", getApiMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const onDelete = async () => {
    if (busy) return;
    const ok = await confirm({ title: "Delete category?", description: `Delete "${category.name}"? If referenced by collection requests, the backend will deactivate it instead.`, confirmLabel: "Delete", cancelLabel: "Cancel", tone: "danger" });
    if (!ok) return;
    setBusy("delete");
    setActionError("");
    setActionSuccess("");
    try {
      const result = await deleteAdminCategory(call, category.id);
      if (result.action === "deleted") {
        toast.success("Category deleted successfully.");
        router.push("/admin/dashboard/categories");
        router.refresh();
        return;
      }
      await onChanged();
      setActionSuccess(`Category was referenced by ${result.referenceCount} collection request(s) and was deactivated instead of deleted.`);
      toast.success("Referenced category deactivated instead of deleted.");
    } catch (err) {
      setActionError(getApiMessage(err));
      toast.error("Category delete failed", getApiMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
      <form onSubmit={onSave} className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm" noValidate>
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[var(--muted)]">Category ID</p>
            <p className="break-all font-mono text-sm font-semibold text-gray-800">{category.id}</p>
          </div>
          <StatusBadge label={category.isActive ? "Active" : "Inactive"} tone={category.isActive ? "bg-green-50 text-green-700" : "bg-gray-100 text-[var(--muted)]"} />
        </div>

        {actionSuccess && <div role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{actionSuccess}</div>}
        {actionError && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{actionError}</div>}

        <div className="grid gap-5">
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium text-gray-700">Name</label>
            <input id="name" value={values.name} onChange={(e) => onChange("name", e.target.value)} maxLength={100} required
              aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "name-error" : undefined}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 ${errors.name ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
            <FieldError id="name-error" message={errors.name} />
          </div>
          <div>
            <label htmlFor="slug" className="mb-1 block text-sm font-medium text-gray-700">Slug</label>
            <input id="slug" value={values.slug} onChange={(e) => onChange("slug", e.target.value)} maxLength={120} required
              aria-invalid={Boolean(errors.slug)} aria-describedby={errors.slug ? "slug-error" : undefined}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 ${errors.slug ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
            <FieldError id="slug-error" message={errors.slug} />
          </div>
          <div>
            <label htmlFor="description" className="mb-1 block text-sm font-medium text-gray-700">Description</label>
            <textarea id="description" value={values.description} onChange={(e) => onChange("description", e.target.value)} minLength={10} maxLength={1000} required rows={4}
              aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? "description-error" : undefined}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 ${errors.description ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
            <FieldError id="description-error" message={errors.description} />
          </div>
          <div>
            <label htmlFor="acceptedWaste" className="mb-1 block text-sm font-medium text-gray-700">Accepted waste items (one per line or comma-separated)</label>
            <textarea id="acceptedWaste" value={values.acceptedWaste} onChange={(e) => onChange("acceptedWaste", e.target.value)} required rows={5}
              aria-invalid={Boolean(errors.acceptedWaste)} aria-describedby={errors.acceptedWaste ? "acceptedWaste-error" : undefined}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 ${errors.acceptedWaste ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
            <FieldError id="acceptedWaste-error" message={errors.acceptedWaste} />
          </div>
          <div>
            <label htmlFor="imageUrl" className="mb-1 block text-sm font-medium text-gray-700">Category image (required)</label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <input id="imageUrl" value={values.imageUrl} onChange={(e) => onChange("imageUrl", e.target.value)} maxLength={500} required
                aria-invalid={Boolean(errors.imageUrl)} aria-describedby={errors.imageUrl ? "imageUrl-error" : undefined}
                className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 ${errors.imageUrl ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
              <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">
                {uploading ? "Uploading..." : "Upload image"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading}
                  onChange={(e) => { const file = e.target.files?.[0] ?? null; void handleImageUpload(file); e.currentTarget.value = ""; }} />
              </label>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">Upload a JPG/PNG/WebP image (max 5 MB) or keep/paste a valid image URL.</p>
            <FieldError id="imageUrl-error" message={errors.imageUrl} />
          </div>
          <div>
            <label htmlFor="pricePerUnit" className="mb-1 block text-sm font-medium text-gray-700">Price per unit (optional)</label>
            <input id="pricePerUnit" type="number" min="0" step="0.01" value={values.pricePerUnit} onChange={(e) => onChange("pricePerUnit", e.target.value)}
              aria-invalid={Boolean(errors.pricePerUnit)} aria-describedby={errors.pricePerUnit ? "pricePerUnit-error" : undefined}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 ${errors.pricePerUnit ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
            <p className="mt-1 text-xs text-[var(--muted)]">Used for backend-calculated final fee (actual collected weight x price per unit). Leave blank if not configured.</p>
            <FieldError id="pricePerUnit-error" message={errors.pricePerUnit} />
          </div>
          <label className="flex items-center gap-3 text-sm text-gray-700">
            <input type="checkbox" checked={values.isActive} onChange={(e) => onChange("isActive", e.target.checked)} className="h-4 w-4 rounded border-gray-300" />
            Active
          </label>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button type="submit" disabled={busy !== null || uploading} className="rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60">{busy === "save" ? "Saving..." : "Save changes"}</button>
          <button type="button" disabled={busy !== null} onClick={() => void onToggle()} className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-60">{busy === "toggle" ? "Updating..." : (category.isActive ? "Deactivate" : "Activate")}</button>
          <button type="button" disabled={busy !== null} onClick={() => void onDelete()} className="rounded-lg bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60">{busy === "delete" ? "Deleting..." : "Delete"}</button>
        </div>
      </form>

      <div className="space-y-6">
        <section className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">Category info</h2>
          <dl className="mt-4 space-y-4 text-sm">
            <div><dt className="text-[var(--muted)]">Created</dt><dd className="mt-1 font-medium text-gray-800">{formatDate(category.createdAt)}</dd></div>
            <div><dt className="text-[var(--muted)]">Last updated</dt><dd className="mt-1 font-medium text-gray-800">{formatDate(category.updatedAt)}</dd></div>
            <div><dt className="text-[var(--muted)]">Accepted waste</dt><dd className="mt-2 flex flex-wrap gap-2">{category.acceptedWaste.map((item) => <span key={item} className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">{item}</span>)}</dd></div>
          </dl>
        </section>
        <section className="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-[var(--foreground)]">Image preview</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Preview uses the current image URL; broken URLs may not display.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl || values.imageUrl || category.imageUrl} alt={category.name} className="mt-4 max-h-64 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
        </section>
      </div>
    </div>
  );
}

export default function AdminCategoryDetailPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params?.id === "string" ? params.id : "";
  const { call, session, isAdmin } = useAdminApi();
  const load = useCallback(async () => getAdminCategory(call, id), [call, id]);
  const { state, refetch } = useCustomerResource<AdminCategory>(`admin-category:${session?.user?.id ?? "anon"}:${id}`, load, isAdmin && !!id);
  const category = state.status === "success" ? state.data ?? null : null;
  const loading = state.status === "loading";
  const error = state.status === "error" ? state.error ?? "" : "";

  return (
    <AdminShell title="Category details" description="View and edit a waste category." actions={<Link href="/admin/dashboard/categories" className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Back to categories</Link>}>
      {error ? <ErrorState message={error} onRetry={() => void refetch()} /> : loading || !category ? <CategoryEditorSkeleton label="Loading category" /> : <CategoryEditor key={category.updatedAt} category={category} onChanged={async () => { syncAfterAdminMasterDataMutation("category"); await refetch(); }} />}
    </AdminShell>
  );
}
