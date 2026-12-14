import {AccountDeletionConfigReader} from "@/config/account_deletion_config";
import {firebaseClientData} from "@/data/firebase_client_data";
import {AccountSessionFailureCode} from "@/domain/account_session";
import {AccountSessionError} from "@/domain/account_session_error";
import {type ContactMessage} from "@/domain/contact_message";
import {ContactSendError, ContactSendFailureCode} from "@/domain/contact_send_error";

const accountDeletionConfigReader = new AccountDeletionConfigReader();

// The backend's answer to a payload it refuses (InvalidRequestError).
const INVALID_REQUEST_REASON = "E632";

export default class ContactApiRepositoryData {
  // Whether the Firebase settings the backend call needs are in this build;
  // without them the form shows its "not set up" notice.
  get isConfigured(): boolean {
    return accountDeletionConfigReader.readAccountDeletionConfig() !== null;
  }

  // Sends the message to the backend's submitFeedback, which stores it in
  // Firestore. App Check starts only here, so opening the page asks reCAPTCHA
  // for nothing, and each message attests with a token of its own.
  async sendAsync(message: ContactMessage, locale: string): Promise<void> {
    const config = accountDeletionConfigReader.readAccountDeletionConfig();
    if (config === null) {
      throw new ContactSendError(ContactSendFailureCode.Unavailable);
    }
    try {
      const client = await firebaseClientData.loadFirebaseClient(config);
      await client.call(
        "submitFeedback",
        {
          category: message.category,
          message: message.message,
          email: message.email,
          name: message.name,
          device: message.device,
          locale,
        },
        {limitedUseAppCheckToken: true},
      );
    } catch (error) {
      this.rethrowAsSendError(error);
    }
  }

  // Every failure the page can name becomes a ContactSendError; one it
  // can't goes on as it came.
  private rethrowAsSendError(error: unknown): never {
    if (error instanceof AccountSessionError) {
      throw new ContactSendError(this.failureForCallError(error));
    }
    // The SDK download failed: the page has no connection.
    if (error instanceof TypeError) {
      throw new ContactSendError(ContactSendFailureCode.Network);
    }
    throw error;
  }

  private failureForCallError(error: AccountSessionError): ContactSendFailureCode {
    const details = error.callable?.details;
    const reason = typeof details === "object" && details !== null ? (details as {reason?: unknown}).reason : undefined;
    if (reason === INVALID_REQUEST_REASON) {
      return ContactSendFailureCode.Invalid;
    }
    return error.code === AccountSessionFailureCode.Network ? ContactSendFailureCode.Network : ContactSendFailureCode.Unavailable;
  }
}
