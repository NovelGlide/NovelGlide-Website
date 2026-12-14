import {AccountSessionFailureCode} from "@/domain/account_session";

export class AccountSessionError extends Error {
  readonly code: AccountSessionFailureCode;
  // The FunctionsError behind it, when a callable failed, for callers that
  // read callable-specific reasons (classifyDeletionError).
  readonly callable: {code: string; details: unknown} | null;

  constructor(code: AccountSessionFailureCode, callable: {code: string; details: unknown} | null = null) {
    super(code);
    this.code = code;
    this.callable = callable;
  }
}
