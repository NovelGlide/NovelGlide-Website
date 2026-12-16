import type {AccountDeletionConfig} from "@/config/account_deletion_config";
import {firebaseClientData} from "@/data/firebase_client_data";
import {AccountSessionFailureCode} from "@/domain/account_session";
import {AccountSessionError} from "@/domain/account_session_error";
import {
  type DeletionRequestStatus,
  DeletionStatusFailureCode,
  DeletionRequestStatusRules,
} from "@/domain/deletion_request_status";
import {DeletionStatusError} from "@/domain/deletion_status_error";


const deletionRequestStatusRules = new DeletionRequestStatusRules();

// localStorage key for the code the reader chose to remember. Only the code:
// no sign-in state, no personal data.
const REMEMBERED_CODE_KEY = "novelglide.deletionRequestCode";

export default class DeletionStatusData {
  // `getDeletionRequestStatus` needs no sign-in, but it does need App Check
  // (reCAPTCHA Enterprise), so it goes through the same Firebase client as
  // the request page, downloaded on the first lookup.
  async fetchStatusAsync(config: AccountDeletionConfig, code: string): Promise<DeletionRequestStatus> {
    let data: unknown;
    try {
      const client = await firebaseClientData.loadFirebaseClient(config);
      data = await client.call("getDeletionRequestStatus", {requestCode: code});
    } catch (error) {
      const network = error instanceof AccountSessionError ? error.code === AccountSessionFailureCode.Network : !navigator.onLine;
      throw new DeletionStatusError(network ? DeletionStatusFailureCode.Network : DeletionStatusFailureCode.Unavailable);
    }
    const parsed = deletionRequestStatusRules.parseDeletionStatusReply(data);
    if (parsed === null) {
      throw new DeletionStatusError(DeletionStatusFailureCode.Unavailable);
    }
    return parsed;
  }

  // Storage can be missing or throw (private windows, blocked site data); the
  // page then just works without remembering.
  readRememberedCode(): string | null {
    try {
      return window.localStorage.getItem(REMEMBERED_CODE_KEY);
    } catch (_error) {
      return null;
    }
  }

  rememberCode(code: string): void {
    try {
      window.localStorage.setItem(REMEMBERED_CODE_KEY, code);
    } catch (error) {
      // Not remembered; the receipt still shows the code and its link.
      console.warn("The request code could not be remembered", error);
    }
  }

  forgetCode(): void {
    try {
      window.localStorage.removeItem(REMEMBERED_CODE_KEY);
    } catch (error) {
      // Nothing stored that we could reach.
      console.warn("The remembered request code could not be cleared", error);
    }
  }
}
