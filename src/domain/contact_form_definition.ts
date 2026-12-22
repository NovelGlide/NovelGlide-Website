// The contact form as the backend's getForm describes it: which fields it asks,
// in order, and the text of each in the page's language. The backend checks a
// sent message against the same definition.

export enum ContactFieldType {
  // One of the options.
  Single = "single",
  // Any of the options, up to `maxSelections`.
  Multiple = "multiple",
  Text = "text",
  Email = "email",
}

export type ContactFieldOption = {
  // What an answer sends.
  code: string;
  label: string;
};

type ContactFieldBase = {
  // The key its answer is sent under.
  id: string;
  required: boolean;
  title: string;
  description: string | null;
};

export type ContactSingleField = ContactFieldBase & {type: ContactFieldType.Single; options: ContactFieldOption[]};

export type ContactMultipleField = ContactFieldBase & {
  type: ContactFieldType.Multiple;
  options: ContactFieldOption[];
  maxSelections: number;
};

// `maxLength` counts UTF-16 code units, as a string's `length` does.
export type ContactTextField = ContactFieldBase & {type: ContactFieldType.Text; maxLength: number};

export type ContactEmailField = ContactFieldBase & {type: ContactFieldType.Email; maxLength: number};

export type ContactField = ContactSingleField | ContactMultipleField | ContactTextField | ContactEmailField;

export type ContactFormDefinition = {fields: ContactField[]};

// A text field that takes more than this gets a box of several lines and a
// character count; a shorter one is a single line.
const SINGLE_LINE_MAX_LENGTH = 200;

// The page's locales, as the backend names them.
const FORM_LOCALES = new Map([
  ["zh-tw", "zh-Hant"],
  ["zh-cn", "zh-Hans"],
]);

export class ContactFormRules {
  toFormLocale(locale: string): string {
    return FORM_LOCALES.get(locale) ?? locale;
  }

  isMultiline(field: ContactTextField): boolean {
    return field.maxLength > SINGLE_LINE_MAX_LENGTH;
  }

  // getForm's answer, or null when any part of it can't be read. A field of an
  // unknown type fails the whole form: leaving it out could hide a required one.
  parseContactForm(data: unknown): ContactFormDefinition | null {
    const rawFields = this.toRecord(data).fields;
    if (!Array.isArray(rawFields) || rawFields.length === 0) {
      return null;
    }
    const fields = rawFields.map((raw) => this.parseField(this.toRecord(raw)));
    if (!fields.every((field) => field !== null)) {
      return null;
    }
    return this.areUnique(fields.map((field) => field.id)) ? {fields} : null;
  }

  private parseField(raw: Record<string, unknown>): ContactField | null {
    const base = this.parseBase(raw);
    if (base === null) {
      return null;
    }
    switch (raw.type) {
      case ContactFieldType.Single: {
        const options = this.parseOptions(raw.options);
        return options === null ? null : {...base, type: raw.type, options};
      }
      case ContactFieldType.Multiple: {
        const options = this.parseOptions(raw.options);
        const {maxSelections} = raw;
        return options === null || !this.isPositiveInteger(maxSelections) ? null : {...base, type: raw.type, options, maxSelections};
      }
      case ContactFieldType.Text:
      case ContactFieldType.Email: {
        const {maxLength} = raw;
        return this.isPositiveInteger(maxLength) ? {...base, type: raw.type, maxLength} : null;
      }
      default:
        return null;
    }
  }

  private parseBase({id, required, title, description}: Record<string, unknown>): ContactFieldBase | null {
    if (!this.isText(id) || typeof required !== "boolean" || !this.isText(title)) {
      return null;
    }
    if (description !== null && typeof description !== "string") {
      return null;
    }
    return {id, required, title, description};
  }

  private parseOptions(raw: unknown): ContactFieldOption[] | null {
    if (!Array.isArray(raw) || raw.length === 0) {
      return null;
    }
    const options: ContactFieldOption[] = [];
    for (const item of raw) {
      const {code, label} = this.toRecord(item);
      if (!this.isText(code) || !this.isText(label)) {
        return null;
      }
      options.push({code, label});
    }
    return this.areUnique(options.map((option) => option.code)) ? options : null;
  }

  private toRecord(value: unknown): Record<string, unknown> {
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  }

  private isText(value: unknown): value is string {
    return typeof value === "string" && value !== "";
  }

  private isPositiveInteger(value: unknown): value is number {
    return typeof value === "number" && Number.isInteger(value) && value > 0;
  }

  private areUnique(values: string[]): boolean {
    return new Set(values).size === values.length;
  }
}
