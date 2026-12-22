import ContactApiRepositoryData from "@/data/contact_api_repository_data";
import type {ContactFormDefinition} from "@/domain/contact_form_definition";
import type {ContactAnswers} from "@/domain/contact_message";

// Facade the browser form loads and sends through; a failed send throws
// ContactSendError.
export default class ContactApiRepository {
  private readonly data: ContactApiRepositoryData;

  constructor(data: ContactApiRepositoryData) {
    this.data = data;
  }

  get isConfigured(): boolean {
    return this.data.isConfigured;
  }

  // The form in the page's language. Throws when it can't be loaded or read.
  loadFormAsync(locale: string): Promise<ContactFormDefinition> {
    return this.data.loadFormAsync(locale);
  }

  sendAsync(answers: ContactAnswers, locale: string): Promise<void> {
    return this.data.sendAsync(answers, locale);
  }
}

// The one shared instance the app uses.
export const contactApiRepository = new ContactApiRepository(new ContactApiRepositoryData());
