import assert from "node:assert/strict";
import { test } from "node:test";
import { getInitials, normalizeAvatarImage } from "../src/lib/avatar";

test("getInitials derives up to two initials from a display name", () => {
  assert.equal(getInitials("Fahim Muntasir Rahat"), "FR");
  assert.equal(getInitials("John Doe"), "JD");
  assert.equal(getInitials("Fahim"), "F");
  assert.equal(getInitials("  john   doe  "), "JD");
  assert.equal(getInitials(""), "");
  assert.equal(getInitials("   "), "");
  assert.equal(getInitials(null), "");
  assert.equal(getInitials(undefined), "");
});

test("normalizeAvatarImage accepts https and blob URLs and rejects empty or invalid values", () => {
  assert.equal(
    normalizeAvatarImage("https://res.cloudinary.com/demo/image/upload/a.jpg"),
    "https://res.cloudinary.com/demo/image/upload/a.jpg",
  );
  assert.equal(
    normalizeAvatarImage("  blob:http://localhost:3000/abc  "),
    "blob:http://localhost:3000/abc",
  );
  assert.equal(normalizeAvatarImage(""), null);
  assert.equal(normalizeAvatarImage("   "), null);
  assert.equal(normalizeAvatarImage(null), null);
  assert.equal(normalizeAvatarImage(undefined), null);
  assert.equal(normalizeAvatarImage("javascript:alert(1)"), null);
  assert.equal(normalizeAvatarImage("not-a-url"), null);
});
