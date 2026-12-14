import {DeletionStatusFailureCode} from "@/domain/deletion_request_status";

export class DeletionStatusError extends Error {
  readonly code: DeletionStatusFailureCode;

  constructor(code: DeletionStatusFailureCode) {
    super(code);
    this.code = code;
  }
}
