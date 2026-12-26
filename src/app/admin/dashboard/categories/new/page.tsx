"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AdminShell from "@/components/admin/admin-shell";
import { FieldError } from "@/components/customer/feedback";
import { useToast } from "@/components/ui/toast";
import { useAdminApi } from "@/hooks/use-admin-api";
import { createAdminCategory, type CategoryPayload } from "@/lib/admin-api";
import { getApiFieldErrors, getApiMessage } from "@/lib/api";
import { syncAfterAdminMasterDataMutation } from "@/lib/resource-sync";
import { fileToBase64, uploadFile, validateImageFile } from "@/lib/upload-api";

const FIELDS = ["name", "slug", "description", "acceptedWaste", "imageUrl", "pricePerUnit", "isActive"] as const;
type Field = (typeof FIELDS)[number];

function parseAcceptedWaste(value: string): string[] {
  return value.split(/\n|,/).map((s) => s.trim()).filter(Boolean);
}

function validate(values: { name: string; slug: string; description: string; acceptedWaste: string; imageUrl: string; pricePerUnit: string }): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  const name = values.name.trim();
  const slug = values.slug.trim();
  const description = values.description.trim();
  const acceptedWaste = parseAcceptedWaste(values.acceptedWaste);
  const imageUrl = values.imageUrl.trim();
  const price = values.pricePerUnit.trim();
  if (price) { const n = Number(price); if (!Number.isFinite(n) || n < 0 || n > 1000000) errors.pricePerUnit = "Price per unit must be a number between 0 and 1000000."; }
  if (name.length < 2 || name.length > 100) errors.name = "Name must be between 2 and 100 characters.";
  if (!/^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/.test(slug) || slug.length < 2 || slug.length > 120) errors.slug = "Slug must be 2-120 chars and contain only letters, numbers, and single hyphens.";
  if (description.length < 10 || description.length > 1000) errors.description = "Description must be between 10 and 1000 characters.";
  if (acceptedWaste.length < 1) errors.acceptedWaste = "Add at least one accepted waste item.";
  if (acceptedWaste.length > 50) errors.acceptedWaste = "Accepted waste cannot exceed 50 items.";
  if (acceptedWaste.some((i) => i.length > 200)) errors.acceptedWaste = "Each accepted waste item must be 200 characters or fewer.";
  if (!/^https?:\/\/\S+$/i.test(imageUrl) || imageUrl.length > 500) errors.imageUrl = "Enter a valid http(s) image URL (max 500 chars).";
  return errors;
}

export default function NewCategoryPage() {
  const router = useRouter();
  const { call, isAdmin } = useAdminApi();
  const toast = useToast();
  const [values, setValues] = useState({ name: "", slug: "", description: "", acceptedWaste: "", imageUrl: "", pricePerUnit: "", isActive: true });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");

  const handleImageUpload = async (file: File | null) => {
    if (!file || uploading) return;
    setErrors((e) => ({ ...e, imageUrl: undefined }));
    setSubmitError("");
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
    setSubmitError("");
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || uploading || !isAdmin) return;
    setSubmitError("");
    const nextErrors = validate(values);
    if (Object.keys(nextErrors).length > 0) { setErrors(nextErrors); return; }
    const payload: CategoryPayload = {
      name: values.name.trim(),
      slug: values.slug.trim().toLowerCase(),
      description: values.description.trim(),
      acceptedWaste: parseAcceptedWaste(values.acceptedWaste),
      imageUrl: values.imageUrl.trim(),
      pricePerUnit: values.pricePerUnit.trim() === "" ? null : Number(values.pricePerUnit),
      isActive: values.isActive,
    };
    setSaving(true);
    try {
      const created = await createAdminCategory(call, payload);
      syncAfterAdminMasterDataMutation("category");
      toast.success("Category created successfully.");
      router.push(`/admin/dashboard/categories/${created.id}`);
      router.refresh();
    } catch (err) {
      const fieldErrors = getApiFieldErrors(err);
      const mapped: Partial<Record<Field, string>> = {};
      for (const f of FIELDS) { if (fieldErrors[f]) mapped[f] = fieldErrors[f]; }
      if (Object.keys(mapped).length > 0) setErrors(mapped);
      setSubmitError(getApiMessage(err));
      toast.error("Category creation failed", getApiMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell title="Create category" description="Add a new waste category. Fields follow the backend validation rules." actions={<Link href="/admin/dashboard/categories" className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Back to categories</Link>}>
      <form onSubmit={onSubmit} className="max-w-3xl eco-card p-6" noValidate>
        <div className="grid gap-5">
          <div>
            <label htmlFor="name" className="mb-1 block text-sm font-medium text-gray-700">Name</label>
            <input id="name" value={values.name} onChange={(e) => onChange("name", e.target.value)} maxLength={100} required
              aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "name-error" : undefined}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${errors.name ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
            <FieldError id="name-error" message={errors.name} />
          </div>
          <div>
            <label htmlFor="slug" className="mb-1 block text-sm font-medium text-gray-700">Slug</label>
            <input id="slug" value={values.slug} onChange={(e) => onChange("slug", e.target.value)} maxLength={120} required placeholder="e.g. plastic-waste"
              aria-invalid={Boolean(errors.slug)} aria-describedby={errors.slug ? "slug-error" : undefined}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${errors.slug ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
            <p className="mt-1 text-xs text-[var(--muted)]">Letters, numbers, and single hyphens only.</p>
            <FieldError id="slug-error" message={errors.slug} />
          </div>
          <div>
            <label htmlFor="description" className="mb-1 block text-sm font-medium text-gray-700">Description</label>
            <textarea id="description" value={values.description} onChange={(e) => onChange("description", e.target.value)} minLength={10} maxLength={1000} required rows={4}
              aria-invalid={Boolean(errors.description)} aria-describedby={errors.description ? "description-error" : undefined}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${errors.description ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
            <FieldError id="description-error" message={errors.description} />
          </div>
          <div>
            <label htmlFor="acceptedWaste" className="mb-1 block text-sm font-medium text-gray-700">Accepted waste items</label>
            <textarea id="acceptedWaste" value={values.acceptedWaste} onChange={(e) => onChange("acceptedWaste", e.target.value)} required rows={4} placeholder="One item per line or comma-separated"
              aria-invalid={Boolean(errors.acceptedWaste)} aria-describedby={errors.acceptedWaste ? "acceptedWaste-error" : undefined}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${errors.acceptedWaste ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
            <p className="mt-1 text-xs text-[var(--muted)]">At least 1 item, max 50 items, each max 200 characters.</p>
            <FieldError id="acceptedWaste-error" message={errors.acceptedWaste} />
          </div>
          <div>
            <label htmlFor="imageUrl" className="mb-1 block text-sm font-medium text-gray-700">Category image (required)</label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <input id="imageUrl" value={values.imageUrl} onChange={(e) => onChange("imageUrl", e.target.value)} maxLength={500} required placeholder="https://..."
                aria-invalid={Boolean(errors.imageUrl)} aria-describedby={errors.imageUrl ? "imageUrl-error" : undefined}
                className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${errors.imageUrl ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
              <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">
                {uploading ? "Uploading..." : "Upload image"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" disabled={uploading}
                  onChange={(e) => { const file = e.target.files?.[0] ?? null; void handleImageUpload(file); e.currentTarget.value = ""; }} />
              </label>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">Upload a JPG/PNG/WebP image (max 5 MB) or paste a valid image URL.</p>
            {(previewUrl || (values.imageUrl && /^https?:\/\//i.test(values.imageUrl))) && (
              <img
                src={previewUrl || values.imageUrl}
                alt="Category preview"
                className="mt-3 h-24 w-24 rounded-xl border border-[var(--border)] object-cover"
              />
            )}
            <FieldError id="imageUrl-error" message={errors.imageUrl} />
          </div>
          <div>
            <label htmlFor="pricePerUnit" className="mb-1 block text-sm font-medium text-gray-700">Price per unit (optional)</label>
            <input id="pricePerUnit" type="number" min="0" step="0.01" value={values.pricePerUnit} onChange={(e) => onChange("pricePerUnit", e.target.value)} placeholder="e.g. 25"
              aria-invalid={Boolean(errors.pricePerUnit)} aria-describedby={errors.pricePerUnit ? "pricePerUnit-error" : undefined}
              className={`w-full rounded-lg border px-4 py-2.5 text-sm outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] ${errors.pricePerUnit ? "border-red-400 bg-red-50/40" : "border-gray-300"}`} />
            <p className="mt-1 text-xs text-[var(--muted)]">Used by backend fee calculation (actual collected weight x price per unit). Leave blank if not configured.</p>
            <FieldError id="pricePerUnit-error" message={errors.pricePerUnit} />
          </div>
          <label className="flex items-center gap-3 text-sm text-gray-700">
            <input type="checkbox" checked={values.isActive} onChange={(e) => onChange("isActive", e.target.checked)} className="h-4 w-4 rounded border-gray-300" />
            Active (visible as selectable category)
          </label>
        </div>

        {submitError && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{submitError}</p>}

        <div className="mt-6 flex flex-wrap gap-3">
          <button type="submit" disabled={saving || uploading} className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60">
            {saving ? "Creating..." : uploading ? "Uploading image..." : "Create category"}
          </button>
          <Link href="/admin/dashboard/categories" className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Cancel</Link>
        </div>
      </form>
    </AdminShell>
  );
}
