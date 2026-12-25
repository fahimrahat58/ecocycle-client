import assert from "node:assert/strict";
import { test } from "node:test";
import { APIError } from "better-auth/api";
import {
  enforceSignUpPasswordPolicy,
  getConfirmPasswordError,
  getRegistrationPasswordError,
} from "../src/lib/registration-password";

test("password shorter than 8 characters fails with clear message", () => {
  assert.equal(getRegistrationPasswordError(""), "Password is required.");
  assert.equal(getRegistrationPasswordError("Ab1234"), "Password must be at least 8 characters.");
  assert.equal(getRegistrationPasswordError("Abcdef1"), "Password must be at least 8 characters.");
});

test("password without an uppercase A-Z letter fails", () => {
  assert.equal(
    getRegistrationPasswordError("password1"),
    "Password must contain at least one uppercase letter (A-Z).",
  );
  assert.equal(
    getRegistrationPasswordError("пароль123"),
    "Password must contain at least one uppercase letter (A-Z).",
  );
});

test("password of 8+ characters with at least one uppercase A-Z letter passes", () => {
  assert.equal(getRegistrationPasswordError("Password"), undefined);
  assert.equal(getRegistrationPasswordError("aBcd1234"), undefined);
});

test("confirm password is required and must match exactly", () => {
  assert.equal(getConfirmPasswordError("Password1", ""), "Confirm password is required.");
  assert.equal(
    getConfirmPasswordError("Password1", "password1"),
    "Confirm password must exactly match password.",
  );
  assert.equal(getConfirmPasswordError("Password1", "Password1"), undefined);
});

test("backend policy rejects invalid sign-up passwords before handler runs", () => {
  for (const badPassword of ["", "short1", "alllowercase1"]) {
    assert.throws(
      () => enforceSignUpPasswordPolicy("/sign-up/email", { password: badPassword }),
      (error: unknown) => {
        assert.ok(error instanceof APIError);
        assert.equal(error.statusCode, 400);
        assert.ok(
          error.body?.code === "PASSWORD_TOO_SHORT" ||
            error.body?.code === "PASSWORD_UPPERCASE_REQUIRED",
        );
        assert.ok(typeof error.body?.message === "string" && error.body.message.length > 0);
        return true;
      },
    );
  }
});

test("backend policy allows valid sign-up password and never touches login, OAuth, or other endpoints", () => {
  assert.doesNotThrow(() =>
    enforceSignUpPasswordPolicy("/sign-up/email", { password: "ValidPass1" }),
  );
  for (const path of [
    "/sign-in/email",
    "/sign-in/social",
    "/reset-password",
    "/change-password",
    "/update-user",
  ]) {
    assert.doesNotThrow(() => enforceSignUpPasswordPolicy(path, { password: "weak" }));
  }
});
