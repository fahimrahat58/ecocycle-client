export type AuthAction = "signin" | "signup" | "signout" | "social";

interface AuthErrorLike {
  code?: string;
  message?: string;
  status?: number;
  statusText?: string;
}

const includesAny = (text: string, needles: string[]): boolean =>
  needles.some((needle) => text.includes(needle));

/**
 * Converts Better Auth errors into safe, user-facing copy. It never echoes
 * credentials, tokens, stack traces, or whether a specific email exists on
 * sign-in (to avoid account enumeration).
 */
export const getAuthErrorMessage = (error: unknown, action: AuthAction): string => {
  const candidate =
    error && typeof error === "object" ? (error as AuthErrorLike) : ({ message: typeof error === "string" ? error : "" } satisfies AuthErrorLike);
  const code = (candidate.code ?? "").toUpperCase();
  const raw = (candidate.message ?? "").trim();
  const text = raw.toLowerCase();
  const status = candidate.status;

  if (status === 429 || code.includes("RATE_LIMIT") || text.includes("too many")) {
    return "Too many attempts. Please wait a moment and try again.";
  }

  if (
    code === "USER_ALREADY_EXISTS" ||
    code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" ||
    includesAny(text, ["already exists", "already registered", "email is taken", "user exists"])
  ) {
    return "An account with this email already exists. Try signing in instead.";
  }

  if (
    code === "INVALID_EMAIL_OR_PASSWORD" ||
    code === "INVALID_PASSWORD" ||
    code === "CREDENTIAL_ACCOUNT_NOT_FOUND" ||
    includesAny(text, ["invalid email or password", "invalid password", "credentials"])
  ) {
    return "Incorrect email or password. Please check your details and try again.";
  }

  if (code === "PASSWORD_TOO_SHORT" || includesAny(text, ["password too short", "at least 8 characters", "password must be at least"])) {
    return "Password must be at least 8 characters.";
  }

  if (code === "PASSWORD_TOO_LONG") {
    return "That password is too long. Please choose a shorter password.";
  }

  if (code === "INVALID_EMAIL" || (text.includes("email") && includesAny(text, ["invalid", "valid email"]))) {
    return "Please enter a valid email address.";
  }

  if (code === "INVALID_PHONE_NUMBER" || (text.includes("phone") && includesAny(text, ["invalid", "valid phone"]))) {
    return "Please enter a valid phone number.";
  }

  if (action === "signout") {
    return "We couldn't sign you out right now. Please try again.";
  }

  if (action === "social") {
    return "Google sign-in couldn't be started. Please try again or use email and password.";
  }

  if (action === "signup") {
    return "We couldn't create your account. Please check your details and try again.";
  }

  return "We couldn't sign you in. Please check your details and try again.";
};
