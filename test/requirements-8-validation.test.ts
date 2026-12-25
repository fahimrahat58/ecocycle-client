import assert from "node:assert/strict";
import { test } from "node:test";
import { APIError } from "better-auth/api";
import {
  enforceSignUpPasswordPolicy,
  enforceSignUpRegistrationFieldsPolicy,
} from "../src/lib/registration-password";
import {
  createEmptyRequestForm,
  getTodayInDhaka,
  isPreferredPickupInPast,
  validateRequestForm,
  type RequestItemFormValue,
} from "../src/lib/collection-request-form";
import { UPLOAD_MAX_BYTES, validateImageFile } from "../src/lib/upload-api";

const CATEGORY_ID = "65f1a2b3c4d5e6f708192a01";
const SERVICE_AREA_ID = "65f1a2b3c4d5e6f708192b02";

const expectApiError = (fn: () => void, status: number, code: string) => {
  assert.throws(fn, (error: unknown) => {
    assert.ok(error instanceof APIError, `Expected APIError, got ${String(error)}`);
    assert.equal(error.statusCode, status);
    const body = (error as unknown as { body?: { code?: string } }).body;
    const errorCode = body?.code ?? (error as unknown as { code?: string }).code;
    assert.equal(errorCode, code);
    return true;
  });
};

test("registration fields policy only runs on /sign-up/email and leaves sign-in/other paths untouched", () => {
  assert.doesNotThrow(() =>
    enforceSignUpRegistrationFieldsPolicy("/sign-in/email", { email: "a@b.com" }),
  );
  assert.doesNotThrow(() =>
    enforceSignUpRegistrationFieldsPolicy("/callback/google", null),
  );
  assert.doesNotThrow(() =>
    enforceSignUpPasswordPolicy("/sign-in/email", { password: "weak" }),
  );
});

test("registration fields policy accepts valid name and phone numbers", () => {
  assert.doesNotThrow(() =>
    enforceSignUpRegistrationFieldsPolicy("/sign-up/email", {
      name: "  Fahim Muntasir  ",
      phoneNumber: "+8801712345678",
      password: "Password1",
    }),
  );
  assert.doesNotThrow(() =>
    enforceSignUpRegistrationFieldsPolicy("/sign-up/email", {
      name: "Al",
      phoneNumber: "(880) 1712-345678",
    }),
  );
});

test("registration fields policy rejects missing, short, and overlong names with 400 INVALID_NAME", () => {
  for (const name of [undefined, "", " ", "A", "x".repeat(101), 42]) {
    expectApiError(
      () => enforceSignUpRegistrationFieldsPolicy("/sign-up/email", { name, phoneNumber: "+8801712345678" }),
      400,
      "INVALID_NAME",
    );
  }
});

test("registration fields policy rejects missing and malformed phone numbers independently", () => {
  for (const phoneNumber of [undefined, "", "   ", null]) {
    expectApiError(
      () => enforceSignUpRegistrationFieldsPolicy("/sign-up/email", { name: "Valid Name", phoneNumber }),
      400,
      "PHONE_NUMBER_REQUIRED",
    );
  }
  for (const phoneNumber of ["12345", "abcdefghijk", "phone-call-me", "+123 456 789 ".repeat(4)]) {
    expectApiError(
      () => enforceSignUpRegistrationFieldsPolicy("/sign-up/email", { name: "Valid Name", phoneNumber }),
      400,
      "INVALID_PHONE_NUMBER",
    );
  }
});

test("getTodayInDhaka and isPreferredPickupInPast use Asia/Dhaka (UTC+06:00) consistently", () => {
  // 2026-05-01 18:00 UTC is 2026-05-02 00:00 in Asia/Dhaka.
  const midnightDhaka = new Date("2026-05-01T18:00:00.000Z");
  assert.equal(getTodayInDhaka(midnightDhaka), "2026-05-02");
  assert.equal(
    getTodayInDhaka(new Date("2026-05-01T17:59:59.999Z")),
    "2026-05-01",
  );

  const nowMs = Date.parse("2026-05-01T19:00:00.000Z"); // 01:00 Dhaka on May 2
  assert.equal(isPreferredPickupInPast("2026-05-02", "00:30", nowMs), true);
  assert.equal(isPreferredPickupInPast("2026-05-02", "02:00", nowMs), false);
  assert.equal(isPreferredPickupInPast("not-a-date", "10:00", nowMs), false);
  assert.equal(isPreferredPickupInPast("2026-05-02", "25:99", nowMs), false);
});

const makeItem = (overrides: Partial<RequestItemFormValue> = {}): RequestItemFormValue => ({
  wasteCategory: CATEGORY_ID,
  quantity: "2",
  unit: "kg",
  description: "",
  imageFile: null,
  imagePreviewUrl: null,
  ...overrides,
});

const makeFutureForm = () => {
  const form = createEmptyRequestForm();
  const tomorrowDhaka = getTodayInDhaka(new Date(Date.now() + 36 * 60 * 60 * 1000));
  return {
    ...form,
    items: [makeItem()],
    serviceArea: SERVICE_AREA_ID,
    wasteDetails: "Mixed recyclable paper and plastic",
    pickupAddress: "12 Green Road, Dhaka",
    preferredPickupDate: tomorrowDhaka,
    preferredPickupTime: "10:30",
  };
};

test("validateRequestForm accepts a valid future request without optional waste images", () => {
  const result = validateRequestForm(makeFutureForm());
  assert.deepEqual(result.errors, {});
  assert.ok(result.payload);
  const payloadItems = result.payload.items ?? [];
  assert.equal(payloadItems.length, 1);
  assert.equal(payloadItems[0]?.wasteCategory, CATEGORY_ID);
});

test("validateRequestForm rejects past pickup dates and past Dhaka times on today", () => {
  const pastDate = validateRequestForm({
    ...makeFutureForm(),
    preferredPickupDate: "2020-01-01",
    preferredPickupTime: "10:00",
  });
  assert.equal(
    pastDate.errors.preferredPickupTime,
    "Preferred pickup date and time cannot be in the past.",
  );

  const today = getTodayInDhaka();
  if (isPreferredPickupInPast(today, "00:00")) {
    const pastTimeToday = validateRequestForm({
      ...makeFutureForm(),
      preferredPickupDate: today,
      preferredPickupTime: "00:00",
    });
    assert.equal(
      pastTimeToday.errors.preferredPickupTime,
      "Preferred pickup date and time cannot be in the past.",
    );
  }
});

test("validateRequestForm enforces waste image type, non-empty size, and 5 MiB max size", () => {
  const emptyFile = new File([], "waste.png", { type: "image/png" });
  const emptyResult = validateRequestForm({
    ...makeFutureForm(),
    items: [makeItem({ imageFile: emptyFile })],
  });
  assert.equal(emptyResult.errors["items.0.image"], "Waste image file cannot be empty.");

  const gifFile = new File(["gif"], "waste.gif", { type: "image/gif" });
  const typeResult = validateRequestForm({
    ...makeFutureForm(),
    items: [makeItem({ imageFile: gifFile })],
  });
  assert.equal(
    typeResult.errors["items.0.image"],
    "Waste image must be a JPEG, PNG, or WebP file.",
  );

  const bigFile = new File([new Uint8Array(1024)], "big.png", { type: "image/png" });
  Object.defineProperty(bigFile, "size", { value: UPLOAD_MAX_BYTES + 1 });
  const sizeResult = validateRequestForm({
    ...makeFutureForm(),
    items: [makeItem({ imageFile: bigFile })],
  });
  assert.equal(sizeResult.errors["items.0.image"], "Waste image must be 5 MiB or smaller.");

  const validImage = new File(["png-bytes"], "ok.png", { type: "image/png" });
  assert.equal(validateImageFile(validImage), null);
});

test("validateRequestForm rejects duplicate categories, non-positive quantity, and short fields", () => {
  const base = makeFutureForm();
  const duplicate = validateRequestForm({
    ...base,
    items: [makeItem(), makeItem()],
  });
  assert.match(duplicate.errors["items.0.wasteCategory"] ?? "", /already listed/);
  assert.match(duplicate.errors["items.1.wasteCategory"] ?? "", /already listed/);

  const zeroQuantity = validateRequestForm({
    ...base,
    items: [makeItem({ quantity: "0" })],
  });
  assert.ok(zeroQuantity.errors["items.0.quantity"]);

  const shortFields = validateRequestForm({
    ...base,
    wasteDetails: "bad",
    pickupAddress: "x",
  });
  assert.ok(shortFields.errors.wasteDetails);
  assert.ok(shortFields.errors.pickupAddress);
});

test("validateImageFile rejects empty, wrong-type, and oversized files while accepting JPEG/PNG/WebP", () => {
  const png = new File(["x"], "a.png", { type: "image/png" });
  const webp = new File(["x"], "a.webp", { type: "image/webp" });
  const jpeg = new File(["x"], "a.jpg", { type: "image/jpeg" });
  assert.equal(validateImageFile(png), null);
  assert.equal(validateImageFile(webp), null);
  assert.equal(validateImageFile(jpeg), null);

  const empty = new File([], "empty.png", { type: "image/png" });
  assert.equal(validateImageFile(empty), "Image file is empty.");

  const svg = new File(["<svg/>"], "icon.svg", { type: "image/svg+xml" });
  assert.equal(validateImageFile(svg), "Image must be a JPG, PNG, or WebP file.");

  const oversized = new File(["x"], "big.jpg", { type: "image/jpeg" });
  Object.defineProperty(oversized, "size", { value: UPLOAD_MAX_BYTES + 1 });
  assert.equal(validateImageFile(oversized), "Image must be 5 MiB or smaller.");
});
