import type {AccountDeletionConfig} from "@/config/account_deletion_config";
import DeletionStatusData from "@/data/deletion_status_data";
import {type DeletionRequestStatus, DeletionRequestStatusRules} from "@/domain/deletion_request_status";

const deletionRequestStatusRules = new DeletionRequestStatusRules();

// Facade for /account/delete/status and the request page's receipt.
// fetchStatus failures throw DeletionStatusError.
export default class DeletionStatusRepository {
  private readonly data: DeletionStatusData;

  constructor(data: DeletionStatusData) {
    this.data = data;
  }

  fetchStatus(config: AccountDeletionConfig, code: string): Promise<DeletionRequestStatus> {
    return this.data.fetchStatusAsync(config, code);
  }

  // The code remembered in this browser, if the reader asked for that.
  readRememberedCode(): string | null {
    const stored = this.data.readRememberedCode();
    return stored === null ? null : deletionRequestStatusRules.normalizeRequestCode(stored);
  }

  // Only when the reader ticks "remember" on the receipt; never by default.
  rememberCode(code: string): void {
    this.data.rememberCode(code);
  }

  forgetCode(): void {
    this.data.forgetCode();
  }
}

// The one shared instance the app uses.
export const deletionStatusRepository = new DeletionStatusRepository(new DeletionStatusData());
