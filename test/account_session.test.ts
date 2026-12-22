import assert from "node:assert/strict";
import {describe, it} from "node:test";
import {
  ApiReason,
  AccountSessionRules,
} from "../src/domain/account_session.ts";
import {AccountDeletionConfigReader} from "../src/config/account_deletion_config.ts";

const accountDeletionConfigReader = new AccountDeletionConfigReader();

const accountSessionRules = new AccountSessionRules();

describe("parseAccountStatusReply", () => {
  it("reads each known status", () => {
    assert.deepEqual(accountSessionRules.parseAccountStatusReply({status: "none", suspension: null}), {status: "none"});
    assert.deepEqual(accountSessionRules.parseAccountStatusReply({status: "active", suspension: null}), {status: "active"});
    assert.deepEqual(accountSessionRules.parseAccountStatusReply({status: "deleting", suspension: null}), {status: "deleting"});
  });

  it("reads when a suspension ends, or that it never does", () => {
    assert.deepEqual(
      accountSessionRules.parseAccountStatusReply({status: "suspended", suspension: {endsAt: "2026-12-01T00:00:00.000Z"}}),
      {status: "suspended", endsAt: new Date("2026-12-01T00:00:00.000Z")},
    );
    assert.deepEqual(
      accountSessionRules.parseAccountStatusReply({status: "suspended", suspension: {endsAt: null}}),
      {status: "suspended", endsAt: null},
    );
  });

  it("rejects a suspension without a readable end", () => {
    assert.equal(accountSessionRules.parseAccountStatusReply({status: "suspended", suspension: null}), null);
    assert.equal(accountSessionRules.parseAccountStatusReply({status: "suspended", suspension: {endsAt: "later"}}), null);
  });

  it("rejects anything else instead of guessing", () => {
    assert.equal(accountSessionRules.parseAccountStatusReply({status: "deleted"}), null);
    assert.equal(accountSessionRules.parseAccountStatusReply({status: "ACTIVE"}), null);
    assert.equal(accountSessionRules.parseAccountStatusReply({}), null);
    assert.equal(accountSessionRules.parseAccountStatusReply(null), null);
    assert.equal(accountSessionRules.parseAccountStatusReply("active"), null);
  });
});

describe("classifyCallableError", () => {
  it("maps the backend's reason codes", () => {
    assert.equal(accountSessionRules.classifyCallableError("functions/unauthenticated", {reason: ApiReason.InvalidToken}), "signInFailed");
    assert.equal(accountSessionRules.classifyCallableError("functions/failed-precondition", {reason: ApiReason.AppUpdateRequired}), "updateRequired");
    assert.equal(accountSessionRules.classifyCallableError("functions/unavailable", {reason: ApiReason.StatusUnavailable}), "unavailable");
  });

  it("treats a timeout as a connection problem", () => {
    assert.equal(accountSessionRules.classifyCallableError("functions/deadline-exceeded", undefined), "network");
  });

  it("falls back to unavailable, including a refusal with no reason", () => {
    assert.equal(accountSessionRules.classifyCallableError("functions/permission-denied", undefined), "unavailable");
    assert.equal(accountSessionRules.classifyCallableError("functions/internal", {reason: "E000"}), "unavailable");
    assert.equal(accountSessionRules.classifyCallableError("functions/invalid-argument", "E156"), "unavailable");
  });
});

describe("classifyAuthError", () => {
  it("separates connection problems from refused credentials", () => {
    assert.equal(accountSessionRules.classifyAuthError("auth/network-request-failed"), "network");
    assert.equal(accountSessionRules.classifyAuthError("auth/invalid-credential"), "signInFailed");
    assert.equal(accountSessionRules.classifyAuthError("auth/missing-or-invalid-nonce"), "signInFailed");
    assert.equal(accountSessionRules.classifyAuthError("auth/internal-error"), "unavailable");
  });
});

describe("parseAccountDeletionConfig", () => {
  const FULL = {
    NEXT_PUBLIC_FIREBASE_API_KEY: "key",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: "project",
    NEXT_PUBLIC_FIREBASE_APP_ID: "app",
    NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY: "recaptcha",
    NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID: "google",
    NEXT_PUBLIC_APPLE_SERVICES_ID: "apple",
  };

  it("reads a complete set", () => {
    assert.deepEqual(accountDeletionConfigReader.parseAccountDeletionConfig(FULL), {
      firebase: {apiKey: "key", projectId: "project", appId: "app"},
      recaptchaEnterpriseSiteKey: "recaptcha",
      googleWebClientId: "google",
      appleServicesId: "apple",
      environment: "staging",
      appCheckDebugToken: null,
    });
  });

  it("calls production only when the build says so", () => {
    assert.equal(accountDeletionConfigReader.parseAccountDeletionConfig({...FULL, NEXT_PUBLIC_API_ENVIRONMENT: "production"})?.environment, "production");
    assert.equal(accountDeletionConfigReader.parseAccountDeletionConfig({...FULL, NEXT_PUBLIC_API_ENVIRONMENT: "Production"})?.environment, "staging");
    assert.equal(accountDeletionConfigReader.parseAccountDeletionConfig({...FULL, NEXT_PUBLIC_API_ENVIRONMENT: undefined})?.environment, "staging");
  });

  it("keeps the App Check debug token for staging only", () => {
    const token = {...FULL, NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN: "debug"};
    assert.equal(accountDeletionConfigReader.parseAccountDeletionConfig(token)?.appCheckDebugToken, "debug");
    assert.equal(
      accountDeletionConfigReader.parseAccountDeletionConfig({...token, NEXT_PUBLIC_API_ENVIRONMENT: "production"})?.appCheckDebugToken,
      null,
    );
  });

  it("is null when any value is missing or blank", () => {
    for (const name of Object.keys(FULL)) {
      assert.equal(accountDeletionConfigReader.parseAccountDeletionConfig({...FULL, [name]: undefined}), null, name);
      assert.equal(accountDeletionConfigReader.parseAccountDeletionConfig({...FULL, [name]: "  "}), null, name);
    }
  });
});

describe("classifyAppCheckError", () => {
  function createError(code: string) {
    return Object.assign(new Error(code), {code});
  }

  it("is a connection failure when the token request got no answer, or the page is offline", () => {
    assert.equal(accountSessionRules.classifyAppCheckError(createError("appCheck/fetch-network-error"), true), "network");
    assert.equal(accountSessionRules.classifyAppCheckError(createError("appCheck/recaptcha-error"), false), "network");
  });

  it("is unavailable when App Check refused", () => {
    assert.equal(accountSessionRules.classifyAppCheckError(createError("appCheck/fetch-status-error"), true), "unavailable");
    assert.equal(accountSessionRules.classifyAppCheckError(createError("appCheck/throttled"), true), "unavailable");
  });

  it("leaves any other error alone", () => {
    for (const error of [new TypeError("x"), createError("functions/internal"), createError("auth/timeout"), null, "appCheck/x"]) {
      assert.equal(accountSessionRules.classifyAppCheckError(error, true), null);
    }
  });
});
