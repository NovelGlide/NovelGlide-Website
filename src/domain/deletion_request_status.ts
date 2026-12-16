// The deletion-result page (/account/delete/status), independent of the browser
// and the network so the rules can be tested on their own.

import {AccountPath} from "./account_paths.ts";

// What the page shows for one request code. Only the status and its times —
// never anything that says whose account it was.
export type DeletionRequestStatus =
  | {kind: "processing"; requestedAt: Date}
  | {kind: "completed"; requestedAt: Date; completedAt: Date; driveDataLeft: boolean}
  // A wrong code, or one past its 30-day retention.
  | {kind: "notFound"};

// The backend's code: 10 characters from an alphabet without 0/O and 1/I/L,
// accepted in either case (DeletionRequestCode in the backend).
const REQUEST_CODE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{10}$/;

export class DeletionRequestStatusRules {
  // Readers type the code off the receipt screen: spaces and hyphens they add
  // are dropped and case is ignored. Anything else is not a code, so it is not
  // sent (the backend would only answer "invalid").
  normalizeRequestCode(input: string): string | null {
    const code = input.replace(/[\s-]/g, "").toUpperCase();
    return REQUEST_CODE_PATTERN.test(code) ? code : null;
  }

  // The code lives after `#` so it never reaches this site's server or its logs.
  requestCodeFromHash(hash: string): string | null {
    const raw = hash.startsWith("#") ? hash.slice(1) : hash;
    if (raw === "") {
      return null;
    }
    try {
      return this.normalizeRequestCode(decodeURIComponent(raw));
    } catch (_error) {
      // A malformed %-escape.
      return null;
    }
  }

  deletionStatusHash(code: string): string {
    return `#${encodeURIComponent(code)}`;
  }

  // A code remembered in this browser (the receipt's "remember" checkbox) is
  // dropped once it can tell the reader nothing more.
  shouldForgetRememberedCode(status: DeletionRequestStatus): boolean {
    return status.kind !== "processing";
  }

  // `getDeletionRequestStatus`'s answer: ISO times, `completedAt` only once the
  // promised scope is deleted. Anything else is unreadable — the page then
  // offers a retry, never a guessed status.
  parseDeletionStatusReply(data: unknown): DeletionRequestStatus | null {
    if (typeof data !== "object" || data === null) {
      return null;
    }
    const reply = data as Record<string, unknown>;
    if (reply.status === "not-found") {
      return {kind: "notFound"};
    }
    const requestedAt = this.parseTime(reply.requestedAt);
    if (requestedAt === null) {
      return null;
    }
    if (reply.status === "processing") {
      return {kind: "processing", requestedAt};
    }
    return reply.status === "completed" ? this.parseCompleted(reply, requestedAt) : null;
  }

  private parseCompleted(reply: Record<string, unknown>, requestedAt: Date): DeletionRequestStatus | null {
    const completedAt = this.parseTime(reply.completedAt);
    const driveDataLeft = typeof reply.driveResult === "string" && DRIVE_DATA_LEFT.has(reply.driveResult);
    return completedAt === null ? null : {kind: "completed", requestedAt, completedAt, driveDataLeft};
  }

  private parseTime(value: unknown): Date | null {
    if (typeof value !== "string") {
      return null;
    }
    const time = new Date(value);
    return Number.isNaN(time.getTime()) ? null : time;
  }
}

// The un-prefixed path; callers add the locale (next-intl getPathname).
export const DELETION_STATUS_PATH = AccountPath.DeletionStatus;

// `driveResult`: what became of the Google Drive sync data, set only once the
// request is completed. Only these two mean data may be left behind and open
// the self-deletion steps by default: the reader used
// cloud sync but the backend held no usable grant, or deleting kept failing.
// `deleted`, `not-linked`, `no-sync-data` and null (a request completed before
// the backend deleted Drive data) keep them closed.
const DRIVE_DATA_LEFT = new Set(["no-authorization", "failed"]);

export enum DeletionStatusFailureCode {
  // No connection, or the request timed out.
  Network = "network",
  // Rate-limited (E657), a server error, or an unreadable reply; a retry may work.
  Unavailable = "unavailable",
}

