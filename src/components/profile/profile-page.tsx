"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { ErrorState, FieldError } from "@/components/customer/feedback";
import { ProfileSkeleton } from "@/components/ui/skeletons";
import { Icons } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useCustomerResource } from "@/hooks/use-customer-resource";
import { syncAfterProfileMutation } from "@/lib/resource-sync";
import { ApiRequestError, getApiMessage } from "@/lib/api";
import {
  getProfile,
  updateProfile,
  type ProfileApiCall,
  type ProfileRole,
  type UpdateProfilePayload,
  type UserProfile,
} from "@/lib/profile-api";
import { publishProfileUpdate } from "@/lib/profile-sync";
import { formatDate } from "@/lib/request-display";
import {
  deleteUpload,
  fileToBase64,
  uploadFile,
  UPLOAD_MAX_BYTES,
} from "@/lib/upload-api";

const PROFILE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type ProfileImageType = (typeof PROFILE_IMAGE_TYPES)[number];

const INPUT_CLASSES =
  "w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)]";

const ROLE_LABELS: Record<ProfileRole, string> = {
  CUSTOMER: "Customer",
  ADMIN: "Admin",
  OPERATOR: "Operator",
};

const ROLE_HINTS: Record<ProfileRole, string> = {
  CUSTOMER: "Only your name, phone number, and profile image can be updated.",
  ADMIN: "Only your name and profile image can be updated.",
  OPERATOR: "Only your name, phone number, and profile image can be updated.",
};

const isSupportedImageType = (value: string): value is ProfileImageType =>
  (PROFILE_IMAGE_TYPES as readonly string[]).includes(value);

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">{label}</p>
      <p className="mt-2 break-words text-sm font-medium text-[var(--foreground)]">{value || "Not provided"}</p>
    </div>
  );
}

interface ProfileBaseline {
  name: string;
  phoneNumber: string;
  image: string | null;
}

// Form state is initialized from the loaded profile and kept in sync with the
// confirmed server response after a save. The parent keys this component by
// the profile's updatedAt so a background refresh also resets it cleanly.
function ProfileEditor({
  profile,
  role,
  call,
  onSaved,
  onReset,
}: {
  profile: UserProfile;
  role: ProfileRole;
  call: ProfileApiCall;
  onSaved: (profile: UserProfile) => void;
  onReset?: () => void;
}) {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const allowPhone = role !== "ADMIN";
  const roleLabel = ROLE_LABELS[role];

  const [baseline, setBaseline] = useState<ProfileBaseline>({
    name: profile.name,
    phoneNumber: profile.phoneNumber ?? "",
    image: profile.image ?? null,
  });
  const [name, setName] = useState(profile.name);
  const [phoneNumber, setPhoneNumber] = useState(profile.phoneNumber ?? "");
  const [image, setImage] = useState<string | null>(profile.image ?? null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [phase, setPhase] = useState<"idle" | "uploading" | "saving">("idle");
  const [formError, setFormError] = useState("");
  const [nameError, setNameError] = useState("");
  const [phoneError, setPhoneError] = useState("");

  // Revoke the object URL whenever a new preview replaces it or the editor unmounts.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const displayImage = previewUrl ?? image;
  const hasChanges =
    name.trim() !== baseline.name ||
    (allowPhone && phoneNumber.trim() !== baseline.phoneNumber) ||
    image !== baseline.image ||
    imageFile !== null;

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;

    if (!isSupportedImageType(file.type)) {
      const message = "Profile image must be a JPEG, PNG, or WebP file.";
      setFormError(message);
      toast.error("Invalid profile image", message);
      event.target.value = "";
      return;
    }
    if (file.size <= 0) {
      const message = "Profile image file cannot be empty.";
      setFormError(message);
      toast.error("Invalid profile image", message);
      event.target.value = "";
      return;
    }
    if (file.size > UPLOAD_MAX_BYTES) {
      const message = "Profile image must be 5 MiB or smaller.";
      setFormError(message);
      toast.error("Invalid profile image", message);
      event.target.value = "";
      return;
    }

    setFormError("");
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    if (saving) return;
    setImage(null);
    setImageFile(null);
    setPreviewUrl(null);
    setFormError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCancel = () => {
    if (saving) return;
    setName(baseline.name);
    setPhoneNumber(baseline.phoneNumber);
    setImage(baseline.image);
    setImageFile(null);
    setPreviewUrl(null);
    setFormError("");
    setNameError("");
    setPhoneError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    onReset?.();
  };

  // Returns the first blocking error (for the summary banner) while recording
  // per-field messages so each input shows its own error next to it.
  const validate = (): string => {
    let firstError = "";
    const trimmedName = name.trim();
    let nextNameError = "";
    if (trimmedName.length < 2) nextNameError = "Full name must be at least 2 characters.";
    else if (trimmedName.length > 100) nextNameError = "Full name must be 100 characters or fewer.";
    setNameError(nextNameError);
    if (nextNameError && !firstError) firstError = nextNameError;

    let nextPhoneError = "";
    if (allowPhone) {
      const trimmedPhone = phoneNumber.trim();
      if (trimmedPhone && !/^[+0-9()\-\s]+$/.test(trimmedPhone)) {
        nextPhoneError = "Phone number contains invalid characters.";
      } else if (trimmedPhone && (trimmedPhone.length < 7 || trimmedPhone.length > 30)) {
        nextPhoneError = "Phone number must be between 7 and 30 characters.";
      }
    }
    setPhoneError(nextPhoneError);
    if (nextPhoneError && !firstError) firstError = nextPhoneError;

    if (imageFile) {
      if (!isSupportedImageType(imageFile.type)) {
        return firstError || "Profile image must be a JPEG, PNG, or WebP file.";
      }
      if (imageFile.size <= 0) {
        return firstError || "Profile image file cannot be empty.";
      }
      if (imageFile.size > UPLOAD_MAX_BYTES) {
        return firstError || "Profile image must be 5 MiB or smaller.";
      }
    }

    if (firstError) return firstError;
    if (!hasChanges) return "You haven't made any changes yet.";
    return "";
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const validationError = validate();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setFormError("");
    setSaving(true);
    let uploadedId: string | null = null;

    try {
      let nextImage = image;

      if (imageFile) {
        setPhase("uploading");
        const contentBase64 = await fileToBase64(imageFile);
        const uploaded = await uploadFile(call, {
          fileName: imageFile.name,
          mimeType: imageFile.type,
          contentBase64,
        });
        uploadedId = uploaded.id;
        if (!isSupportedImageType(uploaded.mimeType)) {
          throw new Error("Uploaded file is not a supported profile image type.");
        }
        nextImage = uploaded.url;
      }

      setPhase("saving");
      const payload: UpdateProfilePayload = {
        name: name.trim(),
        image: nextImage,
      };
      if (allowPhone) {
        payload.phoneNumber = phoneNumber.trim() || undefined;
      }

      const updated = await updateProfile(call, role, payload);
      // The profile update consumed the new upload; the backend now owns
      // cleanup of the previous image.
      uploadedId = null;

      const nextBaseline: ProfileBaseline = {
        name: updated.name,
        phoneNumber: updated.phoneNumber ?? "",
        image: updated.image ?? null,
      };
      setName(updated.name);
      setPhoneNumber(updated.phoneNumber ?? "");
      setImage(updated.image ?? null);
      setImageFile(null);
      setPreviewUrl(null);
      setBaseline(nextBaseline);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onSaved(updated);
      toast.success("Profile updated successfully.");
    } catch (caught) {
      // If the upload succeeded but the profile update was rejected, remove the
      // orphaned upload so no duplicate/abandoned image is left behind. Network
      // failures are excluded because the server may have applied the update.
      if (uploadedId && caught instanceof ApiRequestError) {
        try {
          await deleteUpload(call, uploadedId);
        } catch {
          // Best-effort cleanup only; the original error is surfaced below.
        }
      }
      const message = getApiMessage(caught);
      setFormError(message);
      toast.error("Couldn't update profile", message);
    } finally {
      setSaving(false);
      setPhase("idle");
    }
  };

  const savingLabel = phase === "uploading" ? "Uploading image..." : "Saving changes...";

  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="eco-card p-6">
        <div className="flex items-center gap-4">
          <UserAvatar
            name={name}
            image={displayImage}
            size="xl"
            alt={name.trim() ? `${name.trim()} profile photo` : "Profile photo"}
          />
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold text-[var(--foreground)]">
              {name.trim() || profile.name || "Your profile"}
            </h2>
            <p className="mt-1 truncate text-sm text-[var(--muted)]">{profile.email}</p>
            <span className="mt-2 inline-flex rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)]">
              {roleLabel}
            </span>
          </div>
        </div>

        {imageFile && (
          <p className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs leading-5 text-[var(--muted)]">
            New image selected ({imageFile.name}). This is a preview only — it will be uploaded and saved when you
            choose Save changes.
          </p>
        )}

        <div className="mt-6 rounded-xl border border-[var(--border)] bg-[#f8fbf9] p-4 text-sm leading-6 text-[var(--muted)]">
          Email and role are managed by your authenticated account and cannot be changed here.
        </div>
      </section>

      <section className="eco-card p-6">
        <h2 className="text-lg font-semibold text-[var(--foreground)]">Edit profile</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">{ROLE_HINTS[role]}</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate aria-busy={saving}>
          <div>
            <label htmlFor="profile-name" className="mb-1 block text-sm font-medium text-gray-700">
              Full name
            </label>
            <input
              id="profile-name"
              value={name}
              onChange={(event) => { setName(event.target.value); setNameError(""); setFormError(""); }}
              autoComplete="name"
              maxLength={100}
              disabled={saving}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? "profile-name-error" : undefined}
              className={`${INPUT_CLASSES} ${nameError ? "border-red-400 bg-red-50/40" : ""}`}
            />
            <FieldError id="profile-name-error" message={nameError} />
          </div>

          {allowPhone && (
            <div>
              <label htmlFor="profile-phone" className="mb-1 block text-sm font-medium text-gray-700">
                Phone number
              </label>
              <input
                id="profile-phone"
                value={phoneNumber}
                onChange={(event) => { setPhoneNumber(event.target.value); setPhoneError(""); setFormError(""); }}
                autoComplete="tel"
                inputMode="tel"
                maxLength={30}
                disabled={saving}
                aria-invalid={Boolean(phoneError)}
                aria-describedby={phoneError ? "profile-phone-error" : undefined}
                className={`${INPUT_CLASSES} ${phoneError ? "border-red-400 bg-red-50/40" : ""}`}
              />
              <FieldError id="profile-phone-error" message={phoneError} />
            </div>
          )}

          <div>
            <span className="mb-1 block text-sm font-medium text-gray-700">Profile image</span>
            <div className="flex flex-wrap items-center gap-3">
              <input
                id="profile-image"
                ref={fileInputRef}
                type="file"
                accept={PROFILE_IMAGE_TYPES.join(",")}
                onChange={handleImageChange}
                disabled={saving}
                className="peer sr-only"
              />
              <label
                htmlFor="profile-image"
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--ring)] ${
                  saving ? "pointer-events-none opacity-60" : ""
                }`}
              >
                <Icons.user size={16} />
                {displayImage ? "Change image" : "Upload image"}
              </label>
              {displayImage && (
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Icons.trash size={16} />
                  Remove image
                </button>
              )}
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">
              JPEG, PNG, or WebP up to 5 MiB. Uploaded through the existing Cloudinary-backed uploads API.
            </p>
          </div>

          {formError && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={saving || !hasChanges}
              className="rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? savingLabel : "Save changes"}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              disabled={saving || !hasChanges}
              className="rounded-lg border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Reset
            </button>
            {saving && (
              <span role="status" aria-live="polite" className="text-xs font-medium text-[var(--muted)]">
                {phase === "uploading"
                  ? "Uploading your new profile image…"
                  : "Saving your profile changes…"}
              </span>
            )}
          </div>
        </form>

        <div className="mt-6 border-t border-[var(--border)] pt-6">
          <h3 className="text-sm font-semibold text-[var(--foreground)]">Account details (read-only)</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Email address" value={profile.email} />
            <Field label="Role" value={roleLabel} />
            <Field label="Account status" value={profile.isActive ? "Active" : "Inactive"} />
            <Field label="Account created" value={formatDate(profile.createdAt)} />
            <Field label="Last updated" value={formatDate(profile.updatedAt)} />
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * Shared profile workspace used by the Customer, Operator and Admin profile
 * pages. Each page supplies its own shell and role-guarded API caller.
 */
export function ProfilePageBody({
  role,
  call,
  enabled,
  userId,
}: {
  role: ProfileRole;
  call: ProfileApiCall;
  enabled: boolean;
  userId: string;
}) {
  const [successMessage, setSuccessMessage] = useState("");
  const resourceKey = `profile:${role}:${userId}`;
  const loadProfile = useCallback((): Promise<UserProfile> => getProfile(call, role), [call, role]);
  const { state, refetch, setData } = useCustomerResource<UserProfile>(resourceKey, loadProfile, enabled);

  const handleSaved = (updated: UserProfile) => {
    setData(updated);
    setSuccessMessage("Profile updated successfully.");
    publishProfileUpdate({
      userId: updated.id,
      name: updated.name,
      image: updated.image ?? null,
    });
    // Silently revalidate the profile and identity-bearing lists in the background;
    // the confirmed response is already displayed.
    syncAfterProfileMutation();
  };

  return (
    <>
      {successMessage && (
        <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          {successMessage}
        </p>
      )}
      {state.status === "loading" && <ProfileSkeleton label="Loading profile" />}
      {state.status === "error" && (
        <ErrorState message={state.error ?? "Something went wrong."} onRetry={() => void refetch()} />
      )}

      {state.status === "success" && state.data && (
        <ProfileEditor
          key={`${state.data.id}:${state.data.updatedAt}`}
          profile={state.data}
          role={role}
          call={call}
          onSaved={handleSaved}
          onReset={() => setSuccessMessage("")}
        />
      )}
    </>
  );
}
