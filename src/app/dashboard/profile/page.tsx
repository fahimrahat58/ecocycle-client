"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import DashboardShell from "@/components/customer/dashboard-shell";
import { ErrorState, LoadingState } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { getApiMessage } from "@/lib/api";
import {
  getCustomerProfile,
  updateCustomerProfile,
  type CustomerProfile,
} from "@/lib/customer-api";
import { formatDate } from "@/lib/request-display";
import {
  uploadFile,
  UPLOAD_ACCEPTED_TYPES,
  UPLOAD_MAX_BYTES,
} from "@/lib/upload-api";

const PROFILE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{label}</p>
      <p className="mt-2 text-sm font-medium text-[var(--foreground)]">{value || "Not provided"}</p>
    </div>
  );
}

const readFileAsBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read this file."));
        return;
      }
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read this file."));
    reader.readAsDataURL(file);
  });

export default function CustomerProfilePage() {
  const { call, session, isCustomer } = useCustomerApi();
  const userId = session?.user?.id ?? "anonymous";
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadProfile = useCallback(async (): Promise<CustomerProfile> => getCustomerProfile(call), [call]);
  const { state, refetch } = useCustomerResource<CustomerProfile>(`customer-profile:${userId}`, loadProfile, isCustomer);
  const profile = state.status === "success" ? state.data : null;

  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setPhoneNumber(profile.phoneNumber ?? "");
      setImage(profile.image ?? null);
    }
  }, [profile]);

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    setImageFile(selected);
    setFormError("");
    setFormSuccess("");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (!profile) return;
    if (name.trim().length < 2) {
      setFormError("Name must be at least 2 characters.");
      return;
    }
    if (phoneNumber.trim() && !/^[+0-9()\-\s]+$/.test(phoneNumber.trim())) {
      setFormError("Phone number contains invalid characters.");
      return;
    }
    if (imageFile && !PROFILE_IMAGE_TYPES.includes(imageFile.type as (typeof PROFILE_IMAGE_TYPES)[number])) {
      setFormError("Profile image must be JPEG, PNG, or WebP.");
      return;
    }
    if (imageFile && imageFile.size > UPLOAD_MAX_BYTES) {
      setFormError("Profile image must be 5 MiB or smaller.");
      return;
    }

    setSaving(true);
    try {
      let nextImage = image;
      if (imageFile) {
        const contentBase64 = await readFileAsBase64(imageFile);
        const uploaded = await uploadFile(call, {
          fileName: imageFile.name,
          mimeType: imageFile.type,
          contentBase64,
        });
        if (!PROFILE_IMAGE_TYPES.includes(uploaded.mimeType as (typeof PROFILE_IMAGE_TYPES)[number])) {
          throw new Error("Uploaded file is not a supported profile image type.");
        }
        nextImage = uploaded.url;
      }

      await updateCustomerProfile(call, {
        name: name.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
        image: nextImage,
      });
      setImageFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setFormSuccess("Profile updated successfully.");
      await refetch();
    } catch (caught) {
      setFormError(getApiMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell title="My profile" description="Update your contact details and profile image.">
      {state.status === "loading" && <LoadingState label="Loading profile..." />}
      {state.status === "error" && <ErrorState message={state.error ?? "Something went wrong."} onRetry={() => void refetch()} />}

      {state.status === "success" && profile && (
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <section className="eco-card p-6">
            <div className="flex items-center gap-4">
              {image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image} alt="Profile" className="h-16 w-16 rounded-2xl object-cover" />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-xl font-bold text-[var(--primary)]">
                  {(profile.name || profile.email || "U").trim().slice(0, 1).toUpperCase()}
                </span>
              )}
              <div>
                <h2 className="text-xl font-semibold text-[var(--foreground)]">{profile.name}</h2>
                <p className="mt-1 text-sm text-[var(--muted)]">{profile.email}</p>
                <span className="mt-2 inline-flex rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)]">{profile.role}</span>
              </div>
            </div>
            <div className="mt-6 rounded-xl border border-[var(--border)] bg-[#f8fbf9] p-4 text-sm leading-6 text-[var(--muted)]">
              Email and role are managed by your authenticated account and cannot be changed here.
            </div>
          </section>

          <section className="eco-card p-6">
            <h2 className="text-lg font-semibold text-[var(--foreground)]">Edit profile</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">Only your name, phone number, and profile image can be updated.</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
              <div>
                <label htmlFor="profile-name" className="mb-1 block text-sm font-medium text-gray-700">Full name</label>
                <input id="profile-name" value={name} onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" />
              </div>
              <div>
                <label htmlFor="profile-phone" className="mb-1 block text-sm font-medium text-gray-700">Phone number</label>
                <input id="profile-phone" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" />
              </div>
              <div>
                <label htmlFor="profile-image" className="mb-1 block text-sm font-medium text-gray-700">Profile image</label>
                <input id="profile-image" ref={fileInputRef} type="file" accept={PROFILE_IMAGE_TYPES.join(",")} onChange={handleImageChange}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]" />
                <p className="mt-1 text-xs text-[var(--muted)]">JPEG, PNG, or WebP up to 5 MiB. Uploaded through the existing Cloudinary-backed uploads API.</p>
              </div>
              {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}
              {formSuccess && <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">{formSuccess}</p>}
              <div className="flex gap-3">
                <button type="submit" disabled={saving}
                  className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60">
                  {saving ? "Saving..." : "Save changes"}
                </button>
                {image && <button type="button" onClick={() => { setImage(null); setImageFile(null); }} className="rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)]">Remove image</button>}
              </div>
            </form>

            <div className="mt-6 grid gap-4 border-t border-[var(--border)] pt-6 sm:grid-cols-2">
              <Field label="Email address" value={profile.email} />
              <Field label="Account status" value={profile.isActive ? "Active" : "Inactive"} />
              <Field label="Member since" value={formatDate(profile.createdAt)} />
              <Field label="Last updated" value={formatDate(profile.updatedAt)} />
            </div>
          </section>
        </div>
      )}
    </DashboardShell>
  );
}
