"use client";

import { useState } from "react";
import { Icons } from "@/components/ui/icons";
import { getInitials, normalizeAvatarImage } from "@/lib/avatar";

export type UserAvatarSize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  xs: "h-7 w-7 text-[10px]",
  sm: "h-8 w-8 text-[11px]",
  md: "h-9 w-9 text-xs",
  lg: "h-16 w-16 text-xl",
  xl: "h-20 w-20 text-2xl",
};

const ICON_SIZES: Record<UserAvatarSize, number> = {
  xs: 14,
  sm: 16,
  md: 18,
  lg: 28,
  xl: 36,
};

/**
 * Shared avatar used by the Customer, Operator and Admin dashboards, the
 * public header, and the profile pages.
 *
 * - Renders the uploaded image (circular, `object-cover`) when a usable URL
 *   exists and loads successfully.
 * - Falls back to up to two initials from the user's name.
 * - Falls back to a default user icon when no name is available.
 * - Reacts to image load errors by switching to the initials fallback.
 * - Tracks the failed URL per source, so a new upload URL automatically
 *   retries instead of staying stuck on the fallback.
 */
export function UserAvatar({
  name,
  image,
  size = "md",
  className = "",
  alt,
}: {
  name?: string | null;
  image?: string | null;
  size?: UserAvatarSize;
  className?: string;
  alt?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = normalizeAvatarImage(image);
  const initials = getInitials(name);
  const label = alt ?? (name?.trim() ? `${name.trim()} profile photo` : "Profile photo");

  return (
    <span
      role={src ? undefined : "img"}
      aria-label={src ? undefined : label}
      className={`relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-[var(--primary-soft)] font-bold leading-none text-[var(--primary)] ${SIZE_CLASSES[size]} ${className}`.trim()}
    >
      {src && failedSrc !== src ? (
        // eslint-disable-next-line @next/next/no-img-element -- runtime error fallback required for profile images
        <img
          src={src}
          alt={label}
          className="h-full w-full object-cover"
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setFailedSrc(src)}
        />
      ) : initials ? (
        <span aria-hidden="true" className="select-none">
          {initials}
        </span>
      ) : (
        <Icons.user size={ICON_SIZES[size]} />
      )}
    </span>
  );
}
