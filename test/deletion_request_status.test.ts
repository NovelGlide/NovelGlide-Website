import assert from "node:assert/strict";
import {describe, it} from "node:test";
import {
  DeletionRequestStatusRules,
} from "../src/domain/deletion_request_status.ts";

const deletionRequestStatusRules = new DeletionRequestStatusRules();

describe("normalizeRequestCode", () => {
  it("drops the spaces and hyphens a reader types, and ignores case", () => {
    assert.equal(deletionRequestStatusRules.normalizeRequestCode("  ab3d-EF7h 9k "), "AB3DEF7H9K");
  });

  it("rejects input that cannot be a code", () => {
    assert.equal(deletionRequestStatusRules.normalizeRequestCode(""), null);
    assert.equal(deletionRequestStatusRules.normalizeRequestCode(" - "), null);
    // 0, O, 1, I and L are not in the alphabet.
    assert.equal(deletionRequestStatusRules.normalizeRequestCode("AB0DEF7H9K"), null);
    assert.equal(deletionRequestStatusRules.normalizeRequestCode("ABIDEF7H9K"), null);
    assert.equal(deletionRequestStatusRules.normalizeRequestCode("AB3DEF7H9"), null);
    assert.equal(deletionRequestStatusRules.normalizeRequestCode("AB3DEF7H9KM"), null);
    assert.equal(deletionRequestStatusRules.normalizeRequestCode("代號"), null);
  });
});

describe("requestCodeFromHash", () => {
  it("reads the code after #", () => {
    assert.equal(deletionRequestStatusRules.requestCodeFromHash("#AB3DEF7H9K"), "AB3DEF7H9K");
    assert.equal(deletionRequestStatusRules.requestCodeFromHash("ab3def7h9k"), "AB3DEF7H9K");
  });

  it("round-trips through deletionStatusHash", () => {
    assert.equal(deletionRequestStatusRules.requestCodeFromHash(deletionRequestStatusRules.deletionStatusHash("AB3DEF7H9K")), "AB3DEF7H9K");
  });

  it("is null without a usable code", () => {
    assert.equal(deletionRequestStatusRules.requestCodeFromHash(""), null);
    assert.equal(deletionRequestStatusRules.requestCodeFromHash("#"), null);
    assert.equal(deletionRequestStatusRules.requestCodeFromHash("#%E0%A4%A"), null);
    assert.equal(deletionRequestStatusRules.requestCodeFromHash("#AB3D%2FF7H9K"), null);
  });
});

describe("parseDeletionStatusReply", () => {
  const requestedAt = "2026-11-12T03:00:00.000Z";
  const completedAt = "2026-11-12T11:00:00.000Z";

  it("reads a request in progress", () => {
    assert.deepEqual(
      deletionRequestStatusRules.parseDeletionStatusReply({status: "processing", requestedAt, completedAt: null}),
      {kind: "processing", requestedAt: new Date(requestedAt)},
    );
  });

  it("reads a completed request with both times", () => {
    assert.deepEqual(
      deletionRequestStatusRules.parseDeletionStatusReply({status: "completed", requestedAt, completedAt}),
      {kind: "completed", requestedAt: new Date(requestedAt), completedAt: new Date(completedAt), driveDataLeft: false},
    );
  });

  it("opens the Drive steps only when data may be left behind", () => {
    function left(drive: unknown) {
      const status = deletionRequestStatusRules.parseDeletionStatusReply({status: "completed", requestedAt, completedAt, driveResult: drive});
      return status !== null && status.kind === "completed" && status.driveDataLeft;
    }
    assert.equal(left("no-authorization"), true);
    assert.equal(left("failed"), true);
    assert.equal(left("deleted"), false);
    assert.equal(left("not-linked"), false);
    assert.equal(left("no-sync-data"), false);
    assert.equal(left(null), false);
  });

  it("reads a code that found nothing", () => {
    assert.deepEqual(deletionRequestStatusRules.parseDeletionStatusReply({status: "not-found", requestedAt: null, completedAt: null}), {kind: "notFound"});
  });

  it("never guesses a status from an incomplete or unknown reply", () => {
    assert.equal(deletionRequestStatusRules.parseDeletionStatusReply(null), null);
    assert.equal(deletionRequestStatusRules.parseDeletionStatusReply({status: "completed", requestedAt, completedAt: null}), null);
    assert.equal(deletionRequestStatusRules.parseDeletionStatusReply({status: "processing", requestedAt: null, completedAt: null}), null);
    assert.equal(deletionRequestStatusRules.parseDeletionStatusReply({status: "processing", requestedAt: "soon", completedAt: null}), null);
    assert.equal(deletionRequestStatusRules.parseDeletionStatusReply({status: "deleted", requestedAt, completedAt}), null);
  });
});

describe("shouldForgetRememberedCode", () => {
  it("keeps a code still in progress and forgets one with nothing more to say", () => {
    const requestedAt = new Date();
    assert.equal(deletionRequestStatusRules.shouldForgetRememberedCode({kind: "processing", requestedAt}), false);
    assert.equal(
      deletionRequestStatusRules.shouldForgetRememberedCode({kind: "completed", requestedAt, completedAt: requestedAt, driveDataLeft: false}),
      true,
    );
    assert.equal(deletionRequestStatusRules.shouldForgetRememberedCode({kind: "notFound"}), true);
  });
});
