import assert from "node:assert/strict";
import {describe, it} from "node:test";
import {type ContactFormDefinition, ContactFieldType} from "../src/domain/contact_form_definition.ts";
import {type ContactAnswer, ContactMessageParser} from "../src/domain/contact_message.ts";

const contactMessageParser = new ContactMessageParser();

const CONTACT_EMAIL_MAX_LENGTH = 254;
const CONTACT_MESSAGE_MAX_LENGTH = 5000;
const CONTACT_NAME_MAX_LENGTH = 100;

const TEXTS = {description: null, title: "Title"};
const FORM: ContactFormDefinition = {
  fields: [
    {...TEXTS, id: "category", type: ContactFieldType.Single, required: true, options: [{code: "bug", label: "Bug"}, {code: "account", label: "Account"}]},
    {...TEXTS, id: "device", type: ContactFieldType.Single, required: false, options: [{code: "android", label: "Android"}]},
    {...TEXTS, id: "genres", type: ContactFieldType.Multiple, required: false, maxSelections: 2, options: [{code: "a", label: "A"}, {code: "b", label: "B"}, {code: "c", label: "C"}]},
    {...TEXTS, id: "message", type: ContactFieldType.Text, required: true, maxLength: CONTACT_MESSAGE_MAX_LENGTH},
    {...TEXTS, id: "email", type: ContactFieldType.Email, required: false, maxLength: CONTACT_EMAIL_MAX_LENGTH},
    {...TEXTS, id: "name", type: ContactFieldType.Text, required: false, maxLength: CONTACT_NAME_MAX_LENGTH},
  ],
};

const VALID = {category: "bug", message: "Pages skip.", email: "", name: "", device: ""};

function toAnswers(overrides: Record<string, ContactAnswer>) {
  return new Map<string, ContactAnswer>(Object.entries({...VALID, ...overrides}));
}

// The cleaned answers by field id, null when the message is rejected.
function parse(overrides: Record<string, ContactAnswer>): Record<string, ContactAnswer> | null {
  const result = contactMessageParser.parseContactMessage(FORM, toAnswers(overrides));
  return result.kind === "valid" ? Object.fromEntries(result.answers) : null;
}

describe("parseContactMessage", () => {
  describe("NFC normalization", () => {
    it("composes decomposed text in every field", () => {
      const decomposed = "Cafe\u0301";
      const result = parse({message: decomposed, name: decomposed});
      assert.equal(result?.message, "Caf\u00E9");
      assert.equal(result?.name, "Caf\u00E9");
    });

    it("measures the limit after composing", () => {
      const decomposed = "e\u0301".repeat(CONTACT_NAME_MAX_LENGTH);
      assert.equal(parse({name: decomposed})?.name, "\u00E9".repeat(CONTACT_NAME_MAX_LENGTH));
    });
  });

  describe("message line endings", () => {
    it("turns CRLF and lone CR into LF", () => {
      assert.equal(parse({message: "a\r\nb\rc\nd"})?.message, "a\nb\nc\nd");
    });
  });

  describe("control characters", () => {
    it("drops C0/C1 controls from the message but keeps tab and line feed", () => {
      assert.equal(parse({message: "a\u0000b\u0007c\u001Bd\u007Fe\u0085f\tg\nh"})?.message, "abcdef\tg\nh");
    });

    it("folds tabs and line breaks in the name into single spaces", () => {
      assert.equal(parse({name: "Mika\t\n  \r\nChen"})?.name, "Mika Chen");
    });

    it("drops other controls from the name", () => {
      assert.equal(parse({name: "Mi\u0000ka\u009F"})?.name, "Mika");
    });

    it("rejects an email that contains a line break or tab", () => {
      assert.equal(parse({email: "a@example.com\n"}), null);
      assert.equal(parse({email: "a@exa\tmple.com"}), null);
      assert.equal(parse({email: "a@example.com\r\nBcc: x@y.z"}), null);
    });

    it("rejects an email that contains any other control", () => {
      assert.equal(parse({email: "a\u0000@example.com"}), null);
      assert.equal(parse({email: "a@example.com\u0085"}), null);
    });
  });

  describe("invisible formatting characters", () => {
    it("strips bidi controls and zero-width characters from the name", () => {
      assert.equal(parse({name: "\u202EMi\u200Bka\u2066\u200D\uFEFF\u2069"})?.name, "Mika");
    });

    it("strips bidi controls and zero-width characters from the email", () => {
      assert.equal(parse({email: "\u202Ea\u200B@exam\u2067ple.com\uFEFF"})?.email, "a@example.com");
    });

    it("strips bidi controls from the message but keeps zero-width characters", () => {
      assert.equal(parse({message: "a\u202Ab\u202Ec\u2068d\u200De"})?.message, "abcd\u200De");
    });
  });

  describe("email", () => {
    it("trims and lowercases only the domain", () => {
      assert.equal(parse({email: "  Mika.Chen@Example.COM  "})?.email, "Mika.Chen@example.com");
    });

    it("still rejects an address without a dotted domain", () => {
      assert.equal(parse({email: "mika@localhost"}), null);
      assert.equal(parse({email: "not an email"}), null);
    });

    it("treats a blank email as absent", () => {
      assert.deepEqual(parse({email: " \u200B "}), {category: "bug", message: "Pages skip."});
    });

    it("applies the length limit to the cleaned address", () => {
      // "a@" + three 63-letter labels + a 57-letter label + "co" = 254.
      const domain = `${"b".repeat(63)}.`.repeat(3) + `${"c".repeat(57)}.co`;
      const address = `a@${domain}`;
      assert.equal(address.length, CONTACT_EMAIL_MAX_LENGTH);
      assert.equal(parse({email: `${address}\u200B\u200B`})?.email, address);
      assert.equal(parse({email: `a${address}`}), null);
    });

    it("accepts dot-atom local parts, plus-addressing and subdomains", () => {
      for (const email of ["a+b@x.co", "first.last@mail.example.org", "o'neil_{x}~=$^|*!-@a-b.io"]) {
        assert.equal(parse({email})?.email, email);
      }
    });

    it("rejects URI metacharacters in the local part", () => {
      for (const char of ["?", "#", "%", "&", "/", ";", ":", ",", "<", ">", "\"", "\\", "`", "(", ")", "[", "]"]) {
        assert.equal(parse({email: `a${char}b@example.com`}), null, char);
      }
    });

    it("rejects malformed dot-atoms and over-long local parts", () => {
      assert.equal(parse({email: ".a@example.com"}), null);
      assert.equal(parse({email: "a.@example.com"}), null);
      assert.equal(parse({email: "a..b@example.com"}), null);
      assert.equal(parse({email: `${"a".repeat(65)}@example.com`}), null);
      assert.equal(parse({email: `${"a".repeat(64)}@example.com`})?.email, `${"a".repeat(64)}@example.com`);
    });

    it("rejects domains outside LDH labels with a 2+ letter TLD", () => {
      for (const email of [
        "a@example.c", "a@example.c0m", "a@-example.com", "a@example-.com",
        "a@exa_mple.com", "a@example..com", "a@[127.0.0.1]", "a@example.com?subject=x",
        `a@${"b".repeat(64)}.com`, "a@b@example.com",
      ]) {
        assert.equal(parse({email}), null, email);
      }
    });

    it("rejects non-ASCII addresses, IDN domains included", () => {
      assert.equal(parse({email: "caf\u00E9@example.com"}), null);
      assert.equal(parse({email: "a@b\u00FCcher.de"}), null);
      assert.equal(parse({email: "a@\u4F8B\u3048.jp"}), null);
    });
  });

  describe("emptiness after cleaning", () => {
    it("rejects a message that is empty once cleaned", () => {
      assert.equal(parse({message: " \u0000\u202E\r\n\t "}), null);
    });

    it("leaves out a name that is empty once cleaned", () => {
      assert.deepEqual(parse({name: "\u200B\u202E \t"}), {category: "bug", message: "Pages skip."});
    });
  });

  describe("length limits", () => {
    it("accepts a message at the limit once cleaned", () => {
      const message = "a".repeat(CONTACT_MESSAGE_MAX_LENGTH);
      assert.equal(parse({message: `${message}\u0000\u0000`})?.message, message);
    });

    it("rejects a message over the limit once cleaned", () => {
      assert.equal(parse({message: "a".repeat(CONTACT_MESSAGE_MAX_LENGTH + 1)}), null);
    });

    it("rejects absurdly long raw input before cleaning it", () => {
      // All of it would be stripped, so only the raw guard can reject it.
      const raw = "\u0000".repeat(CONTACT_MESSAGE_MAX_LENGTH * 4 + 1);
      assert.equal(parse({message: `ok${raw}`}), null);
      assert.equal(parse({name: "\u200B".repeat(CONTACT_NAME_MAX_LENGTH * 4 + 1)}), null);
    });
  });

  describe("choices", () => {
    it("sends the chosen options and leaves out what is blank", () => {
      assert.deepEqual(parse({category: "account", device: "android", genres: ["c", "a"]}), {
        category: "account", device: "android", genres: ["c", "a"], message: "Pages skip.",
      });
      assert.deepEqual(parse({genres: []}), {category: "bug", message: "Pages skip."});
    });

    it("rejects a code the form does not list", () => {
      assert.equal(parse({category: "spam"}), null);
      assert.equal(parse({device: "nokia"}), null);
      assert.equal(parse({genres: ["a", "z"]}), null);
    });

    it("rejects too many choices, a repeated one and the wrong kind of answer", () => {
      assert.equal(parse({genres: ["a", "b", "c"]}), null);
      assert.equal(parse({genres: ["a", "a"]}), null);
      assert.equal(parse({genres: "a"}), null);
      assert.equal(parse({category: ["bug"]}), null);
      assert.equal(parse({message: ["text"]}), null);
    });
  });

  it("names every field that is wrong", () => {
    const answers = toAnswers({category: "", email: "mika@localhost", name: "Mika"});
    assert.deepEqual(contactMessageParser.parseContactMessage(FORM, answers), {kind: "invalid", fieldIds: new Set(["category", "email"])});
  });

  it("rejects a required field left blank", () => {
    assert.equal(parse({category: ""}), null);
    assert.equal(parse({message: ""}), null);
  });

  it("leaves out an answer to a field the form does not have", () => {
    assert.deepEqual(parse({extra: "x"}), {category: "bug", message: "Pages skip."});
  });
});

describe("isComplete", () => {
  it("needs every required field and no optional one", () => {
    assert.equal(contactMessageParser.isComplete(FORM, new Map()), false);
    assert.equal(contactMessageParser.isComplete(FORM, toAnswers({category: ""})), false);
    assert.equal(contactMessageParser.isComplete(FORM, toAnswers({message: " \n "})), false);
    assert.equal(contactMessageParser.isComplete(FORM, toAnswers({})), true);
  });

  it("needs one choice of a required multiple field", () => {
    const form: ContactFormDefinition = {fields: FORM.fields.map((field) => ({...field, required: field.id === "genres"}))};
    assert.equal(contactMessageParser.isComplete(form, toAnswers({genres: []})), false);
    assert.equal(contactMessageParser.isComplete(form, toAnswers({genres: ["a"]})), true);
  });
});
