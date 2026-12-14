// A message sent through the website's contact form, checked in the browser
// before it goes to the backend's submitFeedback, which checks it again.

export enum ContactCategory {
  Bug = "bug",
  Feature = "feature",
  Account = "account",
  Other = "other",
}

// The device the sender picked, if any; a blank choice is null, not "other".
export enum ContactDevice {
  Apple = "apple",
  Android = "android",
  Other = "other",
}

// RFC 5321 caps a forward path at 254 characters.
export const CONTACT_EMAIL_MAX_LENGTH = 254;
export const CONTACT_MESSAGE_MAX_LENGTH = 5000;
export const CONTACT_NAME_MAX_LENGTH = 100;

export type ContactMessage = {
  // null when the sender left the field blank: we then have no way to reply.
  email: string | null;
  // null when left blank: the sender stays anonymous.
  name: string | null;
  category: ContactCategory;
  message: string;
  device: ContactDevice | null;
};

// The address is used as a mailto: link to reply, so only characters with no
// meaning in a URI are allowed. The backend (submitFeedback) checks the same
// pattern. Local part: RFC 5322 dot-atom over atext minus
// ? # % & / and backtick, at most 64 characters (RFC 5321). Domain: ASCII
// letter-digit-hyphen labels and a letters-only TLD of 2+ characters. That
// rejects IDN (non-ASCII) domains and non-ASCII local parts; a sender with one
// can leave the field blank.
const EMAIL_LOCAL_ATOM = "[A-Za-z0-9!$'*+=^_{|}~-]+";
const EMAIL_PATTERN = new RegExp(
  "^(?=[^@]{1,64}@)" +
    EMAIL_LOCAL_ATOM + "(?:\\." + EMAIL_LOCAL_ATOM + ")*" +
    "@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\\.)+[A-Za-z]{2,63}$",
);

// Raw input longer than this many times a field's limit is rejected before any
// cleaning runs; cleaning only shortens text, so it could never fit.
const RAW_LENGTH_FACTOR = 4;

// C0 and C1 control characters (U+0000–U+001F, U+007F–U+009F).
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/g;
// The same set minus tab (U+0009) and line feed (U+000A).
const CONTROL_CHARS_EXCEPT_TAB_LF = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;
// Bidi embeddings, overrides and isolates: they reorder how the surrounding
// text displays, so a value can read differently from what it contains.
const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069]/g;
// Zero-width space, non-joiner, joiner and BOM: invisible, so two values that
// look identical can differ.
const ZERO_WIDTH_CHARS = /[\u200B-\u200D\uFEFF]/g;

export class ContactMessageParser {
  private isContactCategory(value: unknown): value is ContactCategory {
    return Object.values(ContactCategory).some((category) => category === value);
  }

  // "" is the select's blank choice; absent and null mean the same. undefined
  // marks a value outside the set.
  private optionalDevice(value: unknown): ContactDevice | null | undefined {
    if (value === undefined || value === null || value === "") {
      return null;
    }
    return Object.values(ContactDevice).find((device) => device === value);
  }

  // Shared shape of the text-field cleaners: null for absent or blank once
  // cleaned, undefined for a value that must reject the whole submission.
  private cleanTextField(
    value: unknown,
    maxLength: number,
    clean: (raw: string) => string | undefined,
  ): string | null | undefined {
    if (value === undefined || value === null) {
      return null;
    }
    if (typeof value !== "string" || value.length > maxLength * RAW_LENGTH_FACTOR) {
      return undefined;
    }
    const cleaned = clean(value.normalize("NFC"));
    if (cleaned === undefined || cleaned.length > maxLength) {
      return undefined;
    }
    return cleaned === "" ? null : cleaned;
  }

  private cleanMessage(text: string): string {
    return text
      .replace(/\r\n?/g, "\n")
      .replace(CONTROL_CHARS_EXCEPT_TAB_LF, "")
      .replace(BIDI_CONTROLS, "")
      .trim();
  }

  // Tabs and line breaks count as whitespace and collapse with the rest; other
  // controls are dropped.
  private cleanName(text: string): string {
    return text
      .replace(BIDI_CONTROLS, "")
      .replace(ZERO_WIDTH_CHARS, "")
      .replace(/[\t\n\v\f\r]/g, " ")
      .replace(CONTROL_CHARS, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  // Any control character, line breaks included, rejects the address: unlike a
  // name it can't be repaired without guessing what was meant. Only the domain is
  // lowercased; the local part is case-sensitive by RFC 5321.
  private cleanEmail(text: string): string | undefined {
    const stripped = text.replace(BIDI_CONTROLS, "").replace(ZERO_WIDTH_CHARS, "");
    if (new RegExp(CONTROL_CHARS.source).test(stripped)) {
      return undefined;
    }
    const trimmed = stripped.trim();
    const at = trimmed.lastIndexOf("@");
    if (at < 0) {
      return trimmed;
    }
    return trimmed.slice(0, at + 1) + trimmed.slice(at + 1).toLowerCase();
  }

  // Returns the cleaned message, or null when any field is missing, malformed or
  // over its limit. Text is NFC-normalized and stripped of controls and invisible
  // formatting first; limits apply to what remains.
  parseContactMessage(input: unknown): ContactMessage | null {
    if (typeof input !== "object" || input === null) {
      return null;
    }
    const fields = input as Record<string, unknown>;

    const cleaned = this.cleanFields(fields);
    if (cleaned === null || !this.isContactCategory(fields.category)) {
      return null;
    }

    return {...cleaned, category: fields.category};
  }

  // Every field but the category, cleaned; null when one is missing, malformed
  // or over its limit.
  private cleanFields(fields: Record<string, unknown>): Omit<ContactMessage, "category"> | null {
    const email = this.cleanTextField(fields.email, CONTACT_EMAIL_MAX_LENGTH, this.cleanEmail);
    const name = this.cleanTextField(fields.name, CONTACT_NAME_MAX_LENGTH, this.cleanName);
    const message = this.cleanTextField(fields.message, CONTACT_MESSAGE_MAX_LENGTH, this.cleanMessage);
    const device = this.optionalDevice(fields.device);
    if (email === undefined || name === undefined || device === undefined || !message) {
      return null;
    }
    if (email !== null && !EMAIL_PATTERN.test(email)) {
      return null;
    }
    return {email, name, message, device};
  }
}

