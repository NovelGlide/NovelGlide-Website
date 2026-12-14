import assert from "node:assert/strict";
import {describe, it} from "node:test";
import {
  DeletionReason,
  RECENT_SIGN_IN_MS,
  BillingStore,
  AccountDeletionRules,
} from "../src/domain/account_deletion.ts";
import {AccountSessionRules} from "../src/domain/account_session.ts";

const accountSessionRules = new AccountSessionRules();

const accountDeletionRules = new AccountDeletionRules();

describe("parseEntitlementReply", () => {
  it("reads the renewal and its store", () => {
    assert.deepEqual(
      accountDeletionRules.parseEntitlementReply({isPro: true, expiresAt: null, isAutoRenewing: true, renewingStore: "play_store"}),
      {isPro: true, isAutoRenewing: true, renewingStore: "play_store", isPaymentPending: false, paymentPendingStore: null},
    );
  });

  it("reads an unknown renewal as null, never as false", () => {
    assert.deepEqual(
      accountDeletionRules.parseEntitlementReply({isPro: true, expiresAt: null, isAutoRenewing: null, renewingStore: null}),
      {isPro: true, isAutoRenewing: null, renewingStore: null, isPaymentPending: false, paymentPendingStore: null},
    );
  });

  it("ignores a store it does not know", () => {
    assert.equal(accountDeletionRules.parseEntitlementReply({isPro: true, isAutoRenewing: true, renewingStore: "stripe"})?.renewingStore, null);
  });

  it("rejects a reply without isPro", () => {
    assert.equal(accountDeletionRules.parseEntitlementReply({isAutoRenewing: false}), null);
    assert.equal(accountDeletionRules.parseEntitlementReply(null), null);
  });
});

describe("parseHasCredits", () => {
  const balance = {subscriptionUnits: 0, subscriptionGrantedUnits: 0, subscriptionExpiresAt: null, nonExpiringUnits: 0, debt: 0};

  it("counts subscription and non-expiring units, less any debt", () => {
    assert.equal(accountDeletionRules.parseHasCredits(balance), false);
    assert.equal(accountDeletionRules.parseHasCredits({...balance, nonExpiringUnits: 5}), true);
    assert.equal(accountDeletionRules.parseHasCredits({...balance, subscriptionUnits: 3}), true);
    assert.equal(accountDeletionRules.parseHasCredits({...balance, nonExpiringUnits: 5, debt: 5}), false);
  });

  it("is null for an unreadable reply", () => {
    assert.equal(accountDeletionRules.parseHasCredits({...balance, debt: "1"}), null);
    assert.equal(accountDeletionRules.parseHasCredits(null), null);
  });
});

describe("parseSuspension", () => {
  it("reads none, a fixed term and a permanent one", () => {
    assert.equal(accountDeletionRules.parseSuspension({nickname: null, suspension: null}), null);
    assert.deepEqual(
      accountDeletionRules.parseSuspension({suspension: {actionId: "A1", startsAt: "2026-11-01T00:00:00Z", endsAt: "2026-12-01T00:00:00Z"}}),
      {endsAt: new Date("2026-12-01T00:00:00Z")},
    );
    assert.deepEqual(accountDeletionRules.parseSuspension({suspension: {actionId: "A1", startsAt: "2026-11-01T00:00:00Z", endsAt: null}}), {endsAt: null});
  });

  it("is undefined when it cannot tell", () => {
    assert.equal(accountDeletionRules.parseSuspension({}), undefined);
    assert.equal(accountDeletionRules.parseSuspension({suspension: {endsAt: "soon"}}), undefined);
    assert.equal(accountDeletionRules.parseSuspension(null), undefined);
  });
});

describe("decideDeletionCheck", () => {
  const notPro = {isPro: false, isAutoRenewing: null, renewingStore: null, isPaymentPending: false, paymentPendingStore: null};

  it("blocks a renewing subscription with its store", () => {
    assert.deepEqual(
      accountDeletionRules.decideDeletionCheck({isPro: true, isAutoRenewing: true, renewingStore: BillingStore.AppStore, isPaymentPending: false, paymentPendingStore: null}, false, null),
      {kind: "subscriptionRenewing", store: "app_store"},
    );
  });

  it("blocks a Pro whose renewal cannot be confirmed", () => {
    assert.deepEqual(accountDeletionRules.decideDeletionCheck({isPro: true, isAutoRenewing: null, renewingStore: null, isPaymentPending: false, paymentPendingStore: null}, false, null), {kind: "subscriptionUnknown"});
  });

  it("lets a cancelled Pro through and warns that it ends", () => {
    assert.deepEqual(
      accountDeletionRules.decideDeletionCheck({isPro: true, isAutoRenewing: false, renewingStore: null, isPaymentPending: false, paymentPendingStore: null}, false, null),
      {kind: "ready", losesProOrCredits: true, suspension: null},
    );
  });

  it("warns about credits, and warns when the balance is unknown", () => {
    assert.equal(accountDeletionRules.decideDeletionCheck(notPro, false, null).kind, "ready");
    assert.deepEqual(accountDeletionRules.decideDeletionCheck(notPro, false, null), {kind: "ready", losesProOrCredits: false, suspension: null});
    assert.deepEqual(accountDeletionRules.decideDeletionCheck(notPro, true, null), {kind: "ready", losesProOrCredits: true, suspension: null});
    assert.deepEqual(accountDeletionRules.decideDeletionCheck(notPro, null, null), {kind: "ready", losesProOrCredits: true, suspension: null});
  });

  it("carries a suspension to the confirm step", () => {
    assert.deepEqual(
      accountDeletionRules.decideDeletionCheck(notPro, false, {endsAt: null}),
      {kind: "ready", losesProOrCredits: false, suspension: {endsAt: null}},
    );
  });
});

describe("needsReauthentication", () => {
  it("asks again a little before the backend's five minutes", () => {
    assert.equal(RECENT_SIGN_IN_MS < 5 * 60 * 1000, true);
    assert.equal(accountDeletionRules.needsReauthentication(0, RECENT_SIGN_IN_MS), false);
    assert.equal(accountDeletionRules.needsReauthentication(0, RECENT_SIGN_IN_MS + 1), true);
  });
});

describe("classifyDeletionError", () => {
  it("reads a renewing subscription's store", () => {
    assert.deepEqual(
      accountDeletionRules.classifyDeletionError("functions/failed-precondition", {reason: DeletionReason.SubscriptionActive, store: "play_store"}),
      {kind: "subscriptionRenewing", store: "play_store"},
    );
    assert.deepEqual(
      accountDeletionRules.classifyDeletionError("functions/failed-precondition", {reason: DeletionReason.SubscriptionActive, store: null}),
      {kind: "subscriptionRenewing", store: null},
    );
  });

  it("asks for a new sign-in on E371", () => {
    assert.deepEqual(
      accountDeletionRules.classifyDeletionError("functions/failed-precondition", {reason: DeletionReason.RecentLoginRequired}),
      {kind: "reauthenticate"},
    );
  });

  it("tells a timeout from a failure", () => {
    assert.deepEqual(accountDeletionRules.classifyDeletionError("functions/deadline-exceeded", undefined), {kind: "timeout"});
    assert.deepEqual(accountDeletionRules.classifyDeletionError("functions/unavailable", {reason: "E903"}), {kind: "failed"});
    assert.deepEqual(accountDeletionRules.classifyDeletionError("functions/internal", undefined), {kind: "failed"});
  });
});

describe("parseDeletionReply", () => {
  it("reads the request code", () => {
    assert.deepEqual(accountDeletionRules.parseDeletionReply({status: "deleting", requestCode: "AB3DEF7H9K"}), {requestCode: "AB3DEF7H9K"});
  });

  it("accepts a request without a code", () => {
    assert.deepEqual(accountDeletionRules.parseDeletionReply({status: "deleting", requestCode: null}), {requestCode: null});
  });

  it("rejects anything but an accepted request", () => {
    assert.equal(accountDeletionRules.parseDeletionReply({status: "active"}), null);
    assert.equal(accountDeletionRules.parseDeletionReply(null), null);
  });
});

describe("classifyAuthError", () => {
  it("names a re-sign-in with an unlinked identity", () => {
    assert.equal(accountSessionRules.classifyAuthError("auth/user-mismatch"), "wrongAccount");
  });
});
