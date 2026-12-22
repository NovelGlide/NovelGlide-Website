import {AccountDeletionConfigReader} from "@/config/account_deletion_config";
import {firebaseClientData} from "@/data/firebase_client_data";
import {AccountSessionFailureCode} from "@/domain/account_session";
import {AccountSessionError} from "@/domain/account_session_error";
import {type ContactFormDefinition, ContactFormRules} from "@/domain/contact_form_definition";
import {ContactFormLoadError} from "@/domain/contact_form_load_error";
import type {ContactAnswers} from "@/domain/contact_message";
import {ContactSendError, ContactSendFailureCode} from "@/domain/contact_send_error";

const accountDeletionConfigReader = new AccountDeletionConfigReader();

const contactFormRules = new ContactFormRules();

// The backend's id of the form this page and the app's feedback page share.
const FORM_ID = "feedback";

// The backend's answer to a payload it refuses (InvalidRequestError).
const INVALID_REQUEST_REASON = "E632";

export default class ContactApiRepositoryData {
  // Whether the Firebase settings the backend call needs are in this build;
  // without them the form shows its "not set up" notice.
  get isConfigured(): boolean {
    return accountDeletionConfigReader.readAccountDeletionConfig() !== null;
  }

  // Reads the form's fields and text from the backend, so changing them takes no
  // deploy. This starts App Check, so opening the page contacts reCAPTCHA.
  async loadFormAsync(locale: string): Promise<ContactFormDefinition> {
    const config = accountDeletionConfigReader.readAccountDeletionConfig();
    if (config === null) {
      throw new ContactFormLoadError("The Firebase settings are missing.");
    }
    const client = await firebaseClientData.loadFirebaseClient(config);
    const form = contactFormRules.parseContactForm(
      await client.call("getForm", {formId: FORM_ID, locale: contactFormRules.toFormLocale(locale)}),
    );
    if (form === null) {
      throw new ContactFormLoadError("The form definition is not one this page can draw.");
    }
    return form;
  }

  // Sends the answers to the backend's submitFeedback, which stores them in
  // Firestore. Each message attests with a single-use App Check token of its
  // own.
  async sendAsync(answers: ContactAnswers, locale: string): Promise<void> {
    const config = accountDeletionConfigReader.readAccountDeletionConfig();
    if (config === null) {
      throw new ContactSendError(ContactSendFailureCode.Unavailable);
    }
    try {
      const client = await firebaseClientData.loadFirebaseClient(config);
      await client.call(
        "submitFeedback",
        {...Object.fromEntries(answers), locale},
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
