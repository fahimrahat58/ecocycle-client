import { APIError } from "better-auth/api";

export const PASSWORD_MIN_LENGTH = 8;
const UPPERCASE_PATTERN = /[A-Z]/;

export const getRegistrationPasswordError = (password: string): string | undefined => {
  if (!password) return "Password is required.";
  if (password.length < PASSWORD_MIN_LENGTH) return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  if (!UPPERCASE_PATTERN.test(password)) return "Password must contain at least one uppercase letter (A-Z).";
  return undefined;
};

export const getConfirmPasswordError = (password: string, confirmPassword: string): string | undefined => {
  if (!confirmPassword) return "Confirm password is required.";
  if (confirmPassword !== password) return "Confirm password must exactly match password.";
  return undefined;
};

/**
 * Server-side registration password policy. Runs only on Better Auth's
 * `/sign-up/email` endpoint; sign-in, OAuth, password reset, and every other
 * auth endpoint return immediately without validation changes.
 * Throws before the sign-up handler executes, preventing user creation.
 */
export const enforceSignUpPasswordPolicy = (path: string, body: unknown): void => {
  if (path !== "/sign-up/email") return;

  const rawPassword =
    body && typeof body === "object" && "password" in body
      ? (body as { password?: unknown }).password
      : undefined;
  const password = typeof rawPassword === "string" ? rawPassword : "";

  const message = getRegistrationPasswordError(password);
  if (message) {
    const code = password.length < PASSWORD_MIN_LENGTH ? "PASSWORD_TOO_SHORT" : "PASSWORD_UPPERCASE_REQUIRED";
    throw new APIError("BAD_REQUEST", { code, message });
  }
};

const SIGNUP_PHONE_PATTERN = /^[+0-9()\-\s]{7,30}$/;

/**
 * Server-side registration name/phone policy for `/sign-up/email` only.
 * Mirrors the registration form rules independently of the client and leaves
 * OAuth, sign-in, and every other Better Auth endpoint untouched.
 */
export const enforceSignUpRegistrationFieldsPolicy = (path: string, body: unknown): void => {
  if (path !== "/sign-up/email") return;

  const fields = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const name = typeof fields.name === "string" ? fields.name.trim() : "";
  if (name.length < 2 || name.length > 100) {
    throw new APIError("BAD_REQUEST", {
      code: "INVALID_NAME",
      message: "Full name must be between 2 and 100 characters.",
    });
  }

  const rawPhone = typeof fields.phoneNumber === "string" ? fields.phoneNumber.trim() : "";
  if (!rawPhone) {
    throw new APIError("BAD_REQUEST", {
      code: "PHONE_NUMBER_REQUIRED",
      message: "Phone number is required.",
    });
  }
  if (!SIGNUP_PHONE_PATTERN.test(rawPhone)) {
    throw new APIError("BAD_REQUEST", {
      code: "INVALID_PHONE_NUMBER",
      message: "Enter a valid phone number (7-30 characters using digits, spaces, +, -, or parentheses).",
    });
  }
};
