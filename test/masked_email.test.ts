import assert from "node:assert/strict";
import {describe, it} from "node:test";
import {EmailMasker} from "../src/presentation/account_deletion/masked_email.ts";

const emailMasker = new EmailMasker();

describe("maskEmail", () => {
  it("keeps the first and last characters of the local part and the domain", () => {
    assert.equal(emailMasker.maskEmail("reader.novelglide@gmail.com"), "r***e@gmail.com");
  });

  it("keeps only the first character of a one-character local part", () => {
    assert.equal(emailMasker.maskEmail("a@example.com"), "a***@example.com");
  });

  it("splits at the last @", () => {
    assert.equal(emailMasker.maskEmail("\"a@b\"@example.com"), "\"***\"@example.com");
  });

  it("masks text with no usable @ whole", () => {
    assert.equal(emailMasker.maskEmail("no-at-sign"), "***");
    assert.equal(emailMasker.maskEmail("@example.com"), "***");
    assert.equal(emailMasker.maskEmail("reader@"), "***");
  });
});
