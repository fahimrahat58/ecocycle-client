"use client";

import { useState, type ReactNode } from "react";
import { safeImageUrl } from "@/lib/media";

export function SafeImage({
  src,
  alt,
  className = "",
  fallback,
  loading = "lazy",
}: {
  src?: string | null;
  alt: string;
  className?: string;
  fallback: ReactNode;
  loading?: "lazy" | "eager";
}) {
  const safe = safeImageUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (!safe || failedSrc === safe) return <>{fallback}</>;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- admin-supplied remote URLs are validated at render time
    <img
      src={safe}
      alt={alt}
      loading={loading}
      className={className}
      onError={() => setFailedSrc(safe)}
    />
  );
}
