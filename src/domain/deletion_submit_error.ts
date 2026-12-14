import type {DeletionSubmitFailure} from "./account_deletion";

// A submit that did not end in an accepted request.
export class DeletionSubmitError extends Error {
  readonly failure: DeletionSubmitFailure;

  constructor(failure: DeletionSubmitFailure) {
    super(failure.kind);
    this.failure = failure;
  }
}
