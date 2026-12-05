import test from "node:test";
import assert from "node:assert/strict";
import validateAdvertisement from "./validateAdvertisement.js";

const validAd = { title: "Study Week", sponsor: "Campus Club" };

test("accepts a valid advertisement", () => {
  assert.equal(validateAdvertisement(validAd), null);
});

test("rejects a blank title", () => {
  assert.equal(
    validateAdvertisement({ ...validAd, title: "   " }),
    "Title is required."
  );
});

test("rejects a sponsor that is not text", () => {
  assert.equal(
    validateAdvertisement({ ...validAd, sponsor: 123 }),
    "Sponsor must be text."
  );
});