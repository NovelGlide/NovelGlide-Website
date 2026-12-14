// Requesting the deletion on /account/delete, after sign-in: what blocks it,
// what the confirm step warns about, and how a submit can end. Independent of
// Firebase and the browser so the rules can be tested on their own.

export enum BillingStore {
  AppStore = "app_store",
  PlayStore = "play_store",
}

// What the confirm step needs to know about the signed-in account.
export type DeletionCheck =
  // A renewing subscription blocks the deletion until it is cancelled.
  // `store` null: billed by neither store the copy covers.
  | {kind: "subscriptionRenewing"; store: BillingStore | null}
  // A payment the store has not settled yet blocks it too. `store` null:
  // billed by neither store the copy covers.
  | {kind: "paymentPending"; store: BillingStore | null}
  // Whether it renews could not be confirmed: 「尚未確認訂閱狀態。」
  | {kind: "subscriptionUnknown"}
  | {
      kind: "ready";
      // Pro or credits left: the confirm step adds 「Pro 權益會立即停止…」.
      losesProOrCredits: boolean;
      // A suspension in effect: the confirm step adds the risk notice
      // (〈帳號停權〉). `endsAt` null: permanent.
      suspension: {endsAt: Date | null} | null;
    };

export type EntitlementReply = {
  isPro: boolean;
  isAutoRenewing: boolean | null;
  renewingStore: BillingStore | null;
  // The store reports a payment it has not settled (`getEntitlement`).
  isPaymentPending: boolean;
  paymentPendingStore: BillingStore | null;
};

export class AccountDeletionRules {
  parseEntitlementReply(data: unknown): EntitlementReply | null {
    if (typeof data !== "object" || data === null) {
      return null;
    }
    const reply = data as Record<string, unknown>;
    if (typeof reply.isPro !== "boolean") {
      return null;
    }
    const isAutoRenewing = reply.isAutoRenewing === true || reply.isAutoRenewing === false ? reply.isAutoRenewing : null;
    return {
      isPro: reply.isPro,
      isAutoRenewing,
      renewingStore: this.parseStore(reply.renewingStore),
      // A missing or non-boolean field reads as false, as the backend does for a
      // cached entitlement document written before the field existed.
      isPaymentPending: reply.isPaymentPending === true,
      paymentPendingStore: this.parseStore(reply.paymentPendingStore),
    };
  }

  parseStore(value: unknown): BillingStore | null {
    return Object.values(BillingStore).find((store) => store === value) ?? null;
  }

  // Whether any narration credits are left, from `getNarrationBalance`; null
  // when the reply is unreadable.
  parseHasCredits(data: unknown): boolean | null {
    if (typeof data !== "object" || data === null) {
      return null;
    }
    const reply = data as Record<string, unknown>;
    const units = [reply.subscriptionUnits, reply.nonExpiringUnits, reply.debt];
    if (!units.every((value) => typeof value === "number" && Number.isFinite(value))) {
      return null;
    }
    const [subscription, nonExpiring, debt] = units as number[];
    return subscription + nonExpiring - debt > 0;
  }

  // The suspension in effect, from `getAccount`; undefined when the reply is
  // unreadable (null is "none").
  parseSuspension(data: unknown): {endsAt: Date | null} | null | undefined {
    if (typeof data !== "object" || data === null || !("suspension" in data)) {
      return undefined;
    }
    const suspension = (data as {suspension: unknown}).suspension;
    if (suspension === null) {
      return null;
    }
    return this.parseEndsAt((suspension as {endsAt?: unknown} | undefined)?.endsAt);
  }

  // A suspension's end: null for one with no end, undefined when unreadable.
  private parseEndsAt(endsAt: unknown): {endsAt: Date | null} | undefined {
    if (endsAt === null) {
      return {endsAt: null};
    }
    const time = typeof endsAt === "string" ? new Date(endsAt) : null;
    return time === null || Number.isNaN(time.getTime()) ? undefined : {endsAt: time};
  }

  // The confirm step's input from the three replies. A missing balance warns
  // anyway: saying credits are cleared when there were none is harmless, the
  // reverse is not.
  decideDeletionCheck(
    entitlement: EntitlementReply,
    hasCredits: boolean | null,
    suspension: {endsAt: Date | null} | null,
  ): DeletionCheck {
    if (entitlement.isPro && entitlement.isAutoRenewing === true) {
      return {kind: "subscriptionRenewing", store: entitlement.renewingStore};
    }
    if (entitlement.isPaymentPending) {
      return {kind: "paymentPending", store: entitlement.paymentPendingStore};
    }
    if (entitlement.isPro && entitlement.isAutoRenewing === null) {
      return {kind: "subscriptionUnknown"};
    }
    return {kind: "ready", losesProOrCredits: entitlement.isPro || hasCredits !== false, suspension};
  }

  needsReauthentication(signedInAt: number, now: number): boolean {
    return now - signedInAt > RECENT_SIGN_IN_MS;
  }

  // A FunctionsError's code and details from `requestAccountDeletion`.
  classifyDeletionError(code: string, details: unknown): DeletionSubmitFailure {
    const reason = this.readReason(details);
    if (reason === DeletionReason.SubscriptionActive) {
      return {kind: "subscriptionRenewing", store: this.parseStore((details as {store?: unknown}).store)};
    }
    if (reason === DeletionReason.PaymentPending) {
      return {kind: "paymentPending", store: this.parseStore((details as {store?: unknown}).store)};
    }
    if (reason === DeletionReason.RecentLoginRequired) {
      return {kind: "reauthenticate"};
    }
    if (code === "functions/deadline-exceeded" || code === "functions/unavailable" && reason === undefined) {
      return {kind: "timeout"};
    }
    return {kind: "failed"};
  }

  // The backend's `details.reason`, when a failure carries one.
  private readReason(details: unknown): unknown {
    return typeof details === "object" && details !== null ? (details as {reason?: unknown}).reason : undefined;
  }

  // `requestAccountDeletion`'s answer: the request code, or null for a request
  // marked by an older build (the receipt then shows no code).
  parseDeletionReply(data: unknown): {requestCode: string | null} | null {
    if (typeof data !== "object" || data === null) {
      return null;
    }
    const reply = data as Record<string, unknown>;
    if (reply.status !== "deleting") {
      return null;
    }
    return {requestCode: typeof reply.requestCode === "string" && reply.requestCode !== "" ? reply.requestCode : null};
  }
}

// `requestAccountDeletion` asks for a sign-in no older than five minutes. The
// page asks the reader to sign in again a little before that, so a submit
// does not race the limit.
export const RECENT_SIGN_IN_MS = 4.5 * 60 * 1000;

export type DeletionSubmitFailure =
  // E825: cancel the renewal first.
  | {kind: "subscriptionRenewing"; store: BillingStore | null}
  // E574: a payment is still pending; the store to send the reader to.
  | {kind: "paymentPending"; store: BillingStore | null}
  // E371: the sign-in is older than five minutes.
  | {kind: "reauthenticate"}
  // No answer in time: 「刪除請求逾時，請稍後再試。」 Whether it was accepted is
  // unknown; a retry answers the first request's code.
  | {kind: "timeout"}
  // Anything else: 「無法刪除帳號，請稍後再試。」
  | {kind: "failed"};

export enum DeletionReason {
  SubscriptionActive = "E825",
  PaymentPending = "E574",
  RecentLoginRequired = "E371",
}

// Apple's subscription management web page.
// A literal, as in the app: no remote value decides where it points.
export const APP_STORE_SUBSCRIPTIONS_URL = "https://apps.apple.com/account/subscriptions";

// Google Play's subscriptions page.
export const PLAY_SUBSCRIPTIONS_URL = "https://play.google.com/store/account/subscriptions";
