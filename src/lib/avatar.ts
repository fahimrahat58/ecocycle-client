/**
 * Shared avatar helpers used by every dashboard (Customer, Operator, Admin)
 * so initials and image handling behave consistently across roles.
 */

const firstCharacter = (value: string): string => {
  const [first] = Array.from(value);
  return first ? first.toUpperCase() : "";
};

/**
 * Returns up to two uppercase initials from a display name:
 *   "Fahim Muntasir Rahat" -> "FR"
 *   "John Doe"             -> "JD"
 *   "Fahim"                -> "F"
 *   "" / null              -> ""
 */
export const getInitials = (name?: string | null): string => {
  const words = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 0);

  if (words.length === 0) return "";
  if (words.length === 1) return firstCharacter(words[0]);
  return `${firstCharacter(words[0])}${firstCharacter(words[words.length - 1])}`;
};

/**
 * Normalises a profile image URL. Empty values and values that are not a
 * usable image URL are treated as "no image" so the avatar falls back to
 * initials (or the default user icon) instead of rendering a broken image.
 * `blob:` URLs are accepted for local "preview before save" previews.
 */
export const normalizeAvatarImage = (image?: string | null): string | null => {
  if (typeof image !== "string") return null;
  const trimmed = image.trim();
  if (!trimmed) return null;
  if (!/^(https?:\/\/|blob:)/i.test(trimmed)) return null;
  return trimmed;
};
