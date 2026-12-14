import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {describe, it} from "node:test";
import {
  APP_STORE_SUBSCRIPTIONS_URL,
  PLAY_SUBSCRIPTIONS_URL,
  BillingStore,
  AccountDeletionRules,
} from "../src/domain/account_deletion.ts";

const accountDeletionRules = new AccountDeletionRules();

const NOT_PRO = {isPro: false, isAutoRenewing: null, renewingStore: null, isPaymentPending: false, paymentPendingStore: null};

describe("parseEntitlementReply, payment pending", () => {
  it("[B2] reads isPaymentPending and its own store, apart from renewingStore", () => {
    assert.deepEqual(
      accountDeletionRules.parseEntitlementReply({
        isPro: true, isAutoRenewing: true, renewingStore: "play_store", isPaymentPending: true, paymentPendingStore: "app_store",
      }),
      {isPro: true, isAutoRenewing: true, renewingStore: "play_store", isPaymentPending: true, paymentPendingStore: "app_store"},
    );
  });

  it("[B2] reads a missing or non-boolean isPaymentPending as not pending", () => {
    assert.equal(accountDeletionRules.parseEntitlementReply({isPro: false, isAutoRenewing: null, renewingStore: null})?.isPaymentPending, false);
    assert.equal(accountDeletionRules.parseEntitlementReply({isPro: false, isPaymentPending: "yes"})?.isPaymentPending, false);
  });

  it("[B2] ignores a pending store it does not know", () => {
    assert.equal(
      accountDeletionRules.parseEntitlementReply({isPro: false, isPaymentPending: true, paymentPendingStore: "stripe"})?.paymentPendingStore,
      null,
    );
  });
});

describe("decideDeletionCheck, payment pending", () => {
  const pending = {...NOT_PRO, isPaymentPending: true};

  it("[B2] blocks a pending payment billed by the App Store", () => {
    assert.deepEqual(
      accountDeletionRules.decideDeletionCheck({...pending, paymentPendingStore: BillingStore.AppStore}, false, null),
      {kind: "paymentPending", store: "app_store"},
    );
  });

  it("[B2] blocks a pending payment billed by Google Play", () => {
    assert.deepEqual(
      accountDeletionRules.decideDeletionCheck({...pending, paymentPendingStore: BillingStore.PlayStore}, false, null),
      {kind: "paymentPending", store: "play_store"},
    );
  });

  it("[B2] blocks a pending payment from an unrecognised store, with no store", () => {
    assert.deepEqual(accountDeletionRules.decideDeletionCheck(pending, false, null), {kind: "paymentPending", store: null});
  });

  it("[B2] takes the store from paymentPendingStore, not renewingStore", () => {
    assert.deepEqual(
      accountDeletionRules.decideDeletionCheck({...pending, renewingStore: BillingStore.PlayStore, paymentPendingStore: BillingStore.AppStore}, false, null),
      {kind: "paymentPending", store: "app_store"},
    );
  });

  it("[B2] blocks a pending payment even when the reply says the user is not Pro", () => {
    assert.equal(accountDeletionRules.decideDeletionCheck({...pending, isPro: false}, true, {endsAt: null}).kind, "paymentPending");
  });

  it("[B3] puts a renewing Pro before a pending payment, as E825 comes before E574", () => {
    assert.deepEqual(
      accountDeletionRules.decideDeletionCheck(
        {isPro: true, isAutoRenewing: true, renewingStore: BillingStore.PlayStore, isPaymentPending: true, paymentPendingStore: BillingStore.AppStore},
        false,
        null,
      ),
      {kind: "subscriptionRenewing", store: "play_store"},
    );
  });

  it("[B2] puts a pending payment before an unknown renewal state, as E574 comes before E903", () => {
    assert.deepEqual(
      accountDeletionRules.decideDeletionCheck({isPro: true, isAutoRenewing: null, renewingStore: null, isPaymentPending: true, paymentPendingStore: BillingStore.AppStore}, false, null),
      {kind: "paymentPending", store: "app_store"},
    );
  });

  it("[B2] blocks a pending payment on a Pro that has cancelled its renewal", () => {
    assert.deepEqual(
      accountDeletionRules.decideDeletionCheck({isPro: true, isAutoRenewing: false, renewingStore: null, isPaymentPending: true, paymentPendingStore: BillingStore.PlayStore}, false, null),
      {kind: "paymentPending", store: "play_store"},
    );
  });

  it("[S6] lets a reader through once the store no longer reports a pending payment", () => {
    assert.deepEqual(
      accountDeletionRules.decideDeletionCheck({isPro: false, isAutoRenewing: null, renewingStore: null, isPaymentPending: false, paymentPendingStore: null}, false, null),
      {kind: "ready", losesProOrCredits: false, suspension: null},
    );
    assert.deepEqual(
      accountDeletionRules.decideDeletionCheck({isPro: true, isAutoRenewing: false, renewingStore: null, isPaymentPending: false, paymentPendingStore: null}, false, null),
      {kind: "ready", losesProOrCredits: true, suspension: null},
    );
  });
});

describe("classifyDeletionError, payment pending", () => {
  it("[B2] goes back to the payment-pending notice on E574, with the store in the refusal", () => {
    assert.deepEqual(
      accountDeletionRules.classifyDeletionError("functions/failed-precondition", {reason: "E574", store: "app_store"}),
      {kind: "paymentPending", store: "app_store"},
    );
    assert.deepEqual(
      accountDeletionRules.classifyDeletionError("functions/failed-precondition", {reason: "E574", store: "play_store"}),
      {kind: "paymentPending", store: "play_store"},
    );
  });

  it("[B2] shows the no-store notice on E574 with a null, missing or unknown store", () => {
    for (const details of [{reason: "E574", store: null}, {reason: "E574"}, {reason: "E574", store: "stripe"}]) {
      assert.deepEqual(accountDeletionRules.classifyDeletionError("functions/failed-precondition", details), {kind: "paymentPending", store: null});
    }
  });

  it("[B3] keeps the renewing notice on E825", () => {
    assert.deepEqual(
      accountDeletionRules.classifyDeletionError("functions/failed-precondition", {reason: "E825", store: "app_store"}),
      {kind: "subscriptionRenewing", store: "app_store"},
    );
    assert.deepEqual(
      accountDeletionRules.classifyDeletionError("functions/failed-precondition", {reason: "E825", store: null}),
      {kind: "subscriptionRenewing", store: null},
    );
  });

  it("[B2] leaves E371, timeouts and other errors classified as before", () => {
    assert.deepEqual(accountDeletionRules.classifyDeletionError("functions/failed-precondition", {reason: "E371"}), {kind: "reauthenticate"});
    assert.deepEqual(accountDeletionRules.classifyDeletionError("functions/deadline-exceeded", undefined), {kind: "timeout"});
    assert.deepEqual(accountDeletionRules.classifyDeletionError("functions/unavailable", undefined), {kind: "timeout"});
    assert.deepEqual(accountDeletionRules.classifyDeletionError("functions/unavailable", {reason: "E903"}), {kind: "failed"});
    assert.deepEqual(accountDeletionRules.classifyDeletionError("functions/failed-precondition", {reason: "E999"}), {kind: "failed"});
    assert.deepEqual(accountDeletionRules.classifyDeletionError("functions/internal", undefined), {kind: "failed"});
  });
});

describe("messages for the payment-pending notice", () => {
  const locales = ["en", "ja", "zh-cn", "zh-tw"];
  function strings(locale: string): Record<string, unknown> {
    return JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), "utf8")).AccountDeletion;
  }

  for (const locale of locales) {
    it(`[B2] ${locale} has the three notices and both store buttons`, () => {
      const copy = strings(locale);
      for (const key of ["paymentPendingAppStore", "paymentPendingPlay", "paymentPendingUnknownStore", "goToAppStore", "goToPlay"]) {
        assert.equal(typeof copy[key], "string", key);
        assert.notEqual(copy[key], "", key);
      }
    });

    it(`[B2] ${locale} names the store in its store notices only`, () => {
      const copy = strings(locale);
      assert.match(String(copy.paymentPendingAppStore), /App Store/);
      assert.match(String(copy.paymentPendingPlay), /Google Play/);
      assert.doesNotMatch(String(copy.paymentPendingUnknownStore), /App Store|Google Play/);
    });


    it(`[B2] ${locale} no longer has manageSubscription`, () => {
      assert.equal("manageSubscription" in strings(locale), false);
    });
  }
});

describe("store subscription page addresses", () => {
  it("[B2] the App Store button opens Apple's subscription page", () => {
    assert.equal(APP_STORE_SUBSCRIPTIONS_URL, "https://apps.apple.com/account/subscriptions");
  });

  it("[B2] the Google Play button opens Google Play's subscription page", () => {
    assert.equal(PLAY_SUBSCRIPTIONS_URL, "https://play.google.com/store/account/subscriptions");
  });
});
