// Why the browser's submission didn't land; each maps to its own message.
// invalid: the backend rejected the fields · network: the request never
// reached the backend · unavailable: anything else, App Check and the rate
// limit included, so the page reveals nothing about the checks.
export enum ContactSendFailureCode {
  Invalid = "invalid",
  Network = "network",
  Unavailable = "unavailable",
}

export class ContactSendError extends Error {
  readonly code: ContactSendFailureCode;

  constructor(code: ContactSendFailureCode) {
    super(code);
    this.code = code;
  }
}
