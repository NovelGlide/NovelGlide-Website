import assert from "node:assert/strict";
import {describe, it} from "node:test";
import {ContactFieldType, ContactFormRules} from "../src/domain/contact_form_definition.ts";
import {supportedLocales} from "../src/i18n/support_locales.ts";

const contactFormRules = new ContactFormRules();

// Fields as getForm sends them: every key is there, null where it does not apply.
const NOTHING = {description: null, options: [], maxSelections: null, maxLength: null};
const CATEGORY = {...NOTHING, id: "category", type: "single", required: true, title: "Category", options: [{code: "bug", label: "Bug report"}]};
const GENRES = {...CATEGORY, id: "genres", type: "multiple", required: false, maxSelections: 3};
const MESSAGE = {...NOTHING, id: "message", type: "text", required: true, title: "Message", maxLength: 5000};
const EMAIL = {...NOTHING, id: "email", type: "email", required: false, title: "Email", description: "To reply.", maxLength: 254};

function parse(...fields: unknown[]) {
  return contactFormRules.parseContactForm({formId: "feedback", version: 1, fields});
}

describe("parseContactForm", () => {
  it("reads every type of field, in order", () => {
    assert.deepEqual(parse(CATEGORY, GENRES, MESSAGE, EMAIL), {
      fields: [
        {id: "category", type: ContactFieldType.Single, required: true, title: "Category", description: null, options: [{code: "bug", label: "Bug report"}]},
        {id: "genres", type: ContactFieldType.Multiple, required: false, title: "Category", description: null, options: [{code: "bug", label: "Bug report"}], maxSelections: 3},
        {id: "message", type: ContactFieldType.Text, required: true, title: "Message", description: null, maxLength: 5000},
        {id: "email", type: ContactFieldType.Email, required: false, title: "Email", description: "To reply.", maxLength: 254},
      ],
    });
  });

  it("fails the whole form for a field of an unknown type", () => {
    assert.equal(parse(CATEGORY, MESSAGE, {...EMAIL, type: "date"}), null);
  });

  it("fails for a field that lacks what its type needs", () => {
    const bad = [
      {...CATEGORY, options: []},
      {...CATEGORY, options: [{code: "bug"}]},
      {...CATEGORY, options: [CATEGORY.options[0], CATEGORY.options[0]]},
      {...GENRES, maxSelections: null},
      {...GENRES, maxSelections: 0},
      {...MESSAGE, maxLength: null},
      {...MESSAGE, maxLength: 1.5},
      {...MESSAGE, id: ""},
      {...MESSAGE, title: null},
      {...MESSAGE, required: "yes"},
      {...MESSAGE, description: 3},
      null,
    ];
    for (const field of bad) {
      assert.equal(parse(CATEGORY, field), null, JSON.stringify(field));
    }
  });

  it("fails for two fields with one id, no fields, and an answer that is not a form", () => {
    assert.equal(parse(MESSAGE, MESSAGE), null);
    assert.equal(parse(), null);
    for (const data of [null, undefined, "form", {}, {fields: "none"}]) {
      assert.equal(contactFormRules.parseContactForm(data), null);
    }
  });
});

describe("toFormLocale", () => {
  it("gives every locale of the site one the backend knows", () => {
    assert.deepEqual(
      new Map(supportedLocales.map((locale) => [locale, contactFormRules.toFormLocale(locale)])),
      new Map([["en", "en"], ["zh-tw", "zh-Hant"], ["zh-cn", "zh-Hans"], ["ja", "ja"]]),
    );
  });
});
