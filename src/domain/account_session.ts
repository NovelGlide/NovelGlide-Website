// Signing in on the account pages, independent of Firebase and the browser so the
// rules can be tested on their own. Mirrors the app: the provider's token is
// checked with `checkAccountStatus` first, and only an active account is signed
// in to Firebase.

export enum SignInProvider {
  Google = "google",
  Apple = "apple",
}

// What `checkAccountStatus` answers for a provider identity. `suspended` is an
// account deleted while suspended: until the suspension ends this identity
// can open no account (〈帳號停權〉).
export enum AccountStatus {
  None = "none",
  Active = "active",
  Deleting = "deleting",
  Suspended = "suspended",
}

export type AccountStatusReply =
  | {status: Exclude<AccountStatus, AccountStatus.Suspended>}
  // `endsAt` null: a permanent suspension.
  | {status: AccountStatus.Suspended; endsAt: Date | null};

export class AccountSessionRules {
  parseAccountStatusReply(data: unknown): AccountStatusReply | null {
    if (typeof data !== "object" || data === null) {
      return null;
    }
    const reply = data as {status?: unknown; suspension?: unknown};
    const status = Object.values(AccountStatus).find((known) => known === reply.status);
    if (status === undefined) {
      return null;
    }
    if (status !== AccountStatus.Suspended) {
      return {status};
    }
    const endsAt = this.parseEndsAt((reply.suspension as {endsAt?: unknown} | null | undefined)?.endsAt);
    return endsAt === undefined ? null : {status, endsAt};
  }

  // A suspension's end: null for a permanent one, undefined when unreadable.
  private parseEndsAt(endsAt: unknown): Date | null | undefined {
    if (endsAt === null) {
      return null;
    }
    const time = typeof endsAt === "string" ? new Date(endsAt) : null;
    return time === null || Number.isNaN(time.getTime()) ? undefined : time;
  }

  // A FunctionsError's code ("functions/<code>") and details, mapped to what the
  // page tells the reader. Anything unknown is "unavailable", never success.
  classifyCallableError(code: string, details: unknown): AccountSessionFailureCode {
    const reason =
      typeof details === "object" && details !== null
        ? (details as {reason?: unknown}).reason
        : undefined;
    switch (reason) {
      case ApiReason.InvalidToken:
        return AccountSessionFailureCode.SignInFailed;
      case ApiReason.AppUpdateRequired:
        return AccountSessionFailureCode.UpdateRequired;
      case ApiReason.StatusUnavailable:
        return AccountSessionFailureCode.Unavailable;
    }
    if (code === "functions/deadline-exceeded") {
      return AccountSessionFailureCode.Network;
    }
    return AccountSessionFailureCode.Unavailable;
  }

  // An error App Check throws when it can't get the token a call needs
  // ("appCheck/<code>"), or null for any other error. Offline, reCAPTCHA fails
  // with a code of its own, so the connection decides first.
  classifyAppCheckError(error: unknown, isOnline: boolean): AccountSessionFailureCode | null {
    const code = error instanceof Error ? (error as {code?: unknown}).code : undefined;
    if (typeof code !== "string" || !code.startsWith("appCheck/")) {
      return null;
    }
    return !isOnline || code === "appCheck/fetch-network-error"
      ? AccountSessionFailureCode.Network
      : AccountSessionFailureCode.Unavailable;
  }

  // A FirebaseError code from `signInWithCredential`.
  classifyAuthError(code: string): AccountSessionFailureCode {
    switch (code) {
      case "auth/network-request-failed":
      case "auth/timeout":
        return AccountSessionFailureCode.Network;
      case "auth/invalid-credential":
      case "auth/user-disabled":
      case "auth/user-token-expired":
      case "auth/missing-or-invalid-nonce":
        return AccountSessionFailureCode.SignInFailed;
      case "auth/user-mismatch":
        return AccountSessionFailureCode.WrongAccount;
      default:
        return AccountSessionFailureCode.Unavailable;
    }
  }
}

// The signed-in NovelGlide account, as much of it as the page needs.
export type AccountSession = {
  provider: SignInProvider;
  email: string | null;
  // Every sign-in method linked to the account; any of them can sign in again
  // before the deletion is submitted.
  linkedProviders: SignInProvider[];
  // When this sign-in happened (ms since epoch), for the five-minute rule.
  signedInAt: number;
};

export type SignInOutcome =
  | {kind: "signedIn"; session: AccountSession}
  // The provider names which account had none (「這個 {Google／Apple} 帳戶…」).
  | {kind: "noAccount"; provider: SignInProvider}
  | {kind: "deleting"}
  | {kind: "suspended"; endsAt: Date | null};

export enum AccountSessionFailureCode {
  // The reader closed the provider's window; nothing to report.
  Cancelled = "cancelled",
  // The provider or Firebase refused the sign-in; trying again may work.
  SignInFailed = "signInFailed",
  // No connection, or the request timed out.
  Network = "network",
  // The backend could not answer for sure, or refused this caller.
  Unavailable = "unavailable",
  // The backend no longer serves this page's version.
  UpdateRequired = "updateRequired",
  // Signing in again picked an identity not linked to this account
  // (auth/user-mismatch).
  WrongAccount = "wrongAccount",
}

// `details.reason` codes from the backend (functions/src/core/accountErrors.ts).
// They are opaque on purpose and never reused, so they are copied, not derived.
export enum ApiReason {
  InvalidToken = "E156",
  StatusUnavailable = "E903",
  AppUpdateRequired = "E590",
}

