import ContactApiRepositoryData from "@/data/contact_api_repository_data";
import type {ContactMessage} from "@/domain/contact_message";

// Facade the browser form sends through; failures throw ContactSendError.
export default class ContactApiRepository {
  private readonly data: ContactApiRepositoryData;

  constructor(data: ContactApiRepositoryData) {
    this.data = data;
  }

  get isConfigured(): boolean {
    return this.data.isConfigured;
  }

  sendAsync(message: ContactMessage, locale: string): Promise<void> {
    return this.data.sendAsync(message, locale);
  }
}

// The one shared instance the app uses.
export const contactApiRepository = new ContactApiRepository(new ContactApiRepositoryData());
