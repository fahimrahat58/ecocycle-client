/**
 * Returns a normalized http(s) URL or null. Used before rendering any
 * admin-supplied image URL so unsafe schemes (javascript:, data:, etc.) are
 * never placed in an <img> src.
 */
export const safeImageUrl = (url?: string | null): string | null => {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
};

export const formatPricePerUnit = (price?: number | null): string | null => {
  if (typeof price !== "number" || !Number.isFinite(price)) return null;
  return new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(price);
};
