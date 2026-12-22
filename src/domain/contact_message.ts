// A message sent through the website's contact form, checked in the browser
// against the form's definition before it goes to the backend's submitFeedback,
// which checks it again.

import {
  type ContactField,
  type ContactFormDefinition,
  ContactFieldType,
  ContactFormRules,
  type ContactMultipleField,
} from "./contact_form_definition.ts";

// Text, an option's code, or the codes of a `multiple` field.
export type ContactAnswer = string | string[];

// Answers by field id. A Map, since the ids come from the backend and a plain
// object already has keys of its own.
export type ContactAnswers = ReadonlyMap<string, ContactAnswer>;

export type ContactMessageResult =
  // The cleaned answers, without the fields left blank.
  | {kind: "valid"; answers: ContactAnswers}
  // The fields that are missing, malformed or over their limit.
  | {kind: "invalid"; fieldIds: ReadonlySet<string>};

const contactFormRules = new ContactFormRules();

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
  // Whether every required field has something in it, so the form can be sent.
  // What it holds is checked by parseContactMessage.
  isComplete(form: ContactFormDefinition, answers: ContactAnswers): boolean {
    return form.fields.every((field) => {
      const answer = answers.get(field.id) ?? "";
      return !field.required || (typeof answer === "string" ? answer.trim() : answer).length > 0;
    });
  }

  // Text is NFC-normalized and stripped of controls and invisible formatting
  // before it is checked; limits apply to what remains.
  parseContactMessage(form: ContactFormDefinition, answers: ContactAnswers): ContactMessageResult {
    const parsed = new Map<string, ContactAnswer>();
    const invalidIds = new Set<string>();
    for (const field of form.fields) {
      const answer = this.parseAnswer(field, answers.get(field.id));
      if (answer === undefined || (answer === null && field.required)) {
        invalidIds.add(field.id);
      } else if (answer !== null) {
        parsed.set(field.id, answer);
      }
    }
    return invalidIds.size === 0 ? {kind: "valid", answers: parsed} : {kind: "invalid", fieldIds: invalidIds};
  }

  // null for a field left blank, undefined for an answer that must reject the
  // whole submission.
  private parseAnswer(field: ContactField, answer: ContactAnswer | undefined): ContactAnswer | null | undefined {
    if (answer === undefined || answer.length === 0) {
      return null;
    }
    if (field.type === ContactFieldType.Multiple) {
      return this.parseCodes(field, answer);
    }
    if (typeof answer !== "string") {
      return undefined;
    }
    switch (field.type) {
      case ContactFieldType.Single:
        return field.options.find((option) => option.code === answer)?.code;
      case ContactFieldType.Email:
        return this.parseEmail(answer, field.maxLength);
      case ContactFieldType.Text:
        return this.cleanTextField(
          answer,
          field.maxLength,
          contactFormRules.isMultiline(field) ? this.cleanMultilineText : this.cleanSingleLineText,
        );
    }
  }

  private parseCodes(field: ContactMultipleField, answer: ContactAnswer): string[] | undefined {
    if (typeof answer === "string" || answer.length > field.maxSelections || new Set(answer).size !== answer.length) {
      return undefined;
    }
    return answer.every((code) => field.options.some((option) => option.code === code)) ? answer : undefined;
  }

  private parseEmail(answer: string, maxLength: number): string | null | undefined {
    const email = this.cleanTextField(answer, maxLength, this.cleanEmail);
    return typeof email === "string" && !EMAIL_PATTERN.test(email) ? undefined : email;
  }

  // Shared shape of the text-field cleaners: null for a text that is blank once
  // cleaned, undefined for a value that must reject the whole submission.
  private cleanTextField(
    value: string,
    maxLength: number,
    clean: (raw: string) => string | undefined,
  ): string | null | undefined {
    if (value.length > maxLength * RAW_LENGTH_FACTOR) {
      return undefined;
    }
    const cleaned = clean(value.normalize("NFC"));
    if (cleaned === undefined || cleaned.length > maxLength) {
      return undefined;
    }
    return cleaned === "" ? null : cleaned;
  }

  private cleanMultilineText(text: string): string {
    return text
      .replace(/\r\n?/g, "\n")
      .replace(CONTROL_CHARS_EXCEPT_TAB_LF, "")
      .replace(BIDI_CONTROLS, "")
      .trim();
  }

  // Tabs and line breaks count as whitespace and collapse with the rest; other
  // controls are dropped.
  private cleanSingleLineText(text: string): string {
    return text
      .replace(BIDI_CONTROLS, "")
      .replace(ZERO_WIDTH_CHARS, "")
      .replace(/[\t\n\v\f\r]/g, " ")
      .replace(CONTROL_CHARS, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  // Any control character, line breaks included, rejects the address: unlike a
  // single line of text, it can't be repaired without guessing what was meant.
  // Only the domain is lowercased; the local part is case-sensitive by RFC 5321.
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
}
