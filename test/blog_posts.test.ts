import assert from "node:assert/strict";
import {readFileSync, readdirSync} from "node:fs";
import {join} from "node:path";
import {describe, it} from "node:test";
import {BlogPostFileParser} from "../src/domain/blog_post_file_parser.ts";
import {BlogPostFileError} from "../src/domain/blog_post_file_error.ts";
import {supportedLocales} from "../src/i18n/support_locales.ts";

const parser = new BlogPostFileParser();
const CONTENT_DIR = join(import.meta.dirname, "..", "content", "blog");
const MESSAGES_DIR = join(import.meta.dirname, "..", "messages");

const VALID = [
  "---",
  "title: \"A title: with a colon\"",
  "date: 2026-07-20",
  "description: \"What the post is about.\"",
  "tags: [\"getting-started\", \"privacy\"]",
  "---",
  "",
  "## Hello",
  "",
  "Body text.",
  "",
].join("\n");

function withLine(key: string, line: string | null): string {
  return VALID.split("\n")
    .flatMap((current) => (current.startsWith(`${key}:`) ? (line === null ? [] : [line]) : [current]))
    .join("\n");
}

describe("BlogPostFileParser", () => {
  it("reads the front matter and the body", () => {
    const {meta, body} = parser.parse("my-post", "en", VALID);
    assert.deepEqual(meta, {
      slug: "my-post",
      locale: "en",
      title: "A title: with a colon",
      date: "2026-07-20",
      description: "What the post is about.",
      tags: ["getting-started", "privacy"],
      coverUrl: null,
    });
    assert.equal(body, "## Hello\n\nBody text.\n");
  });

  it("accepts CRLF line endings and a byte order mark", () => {
    const {meta} = parser.parse("my-post", "ja", `﻿${VALID.replace(/\n/g, "\r\n")}`);
    assert.equal(meta.title, "A title: with a colon");
  });

  it("makes a cover under public/ absolute and keeps an https cover", () => {
    const local = parser.parse("my-post", "en", withLine("tags", "tags: []\ncover: /blog/my-post/cover.png"));
    assert.equal(local.meta.coverUrl, "https://novelglide.kai-wu.net/blog/my-post/cover.png");
    const remote = parser.parse("my-post", "en", withLine("tags", "tags: []\ncover: \"https://example.com/c.png\""));
    assert.equal(remote.meta.coverUrl, "https://example.com/c.png");
  });

  const rejected: [string, string, string, string][] = [
    ["a slug with capitals", "My-Post", "en", VALID],
    ["an unsupported locale", "my-post", "fr", VALID],
    ["a file with no front matter", "my-post", "en", "## Hello\n"],
    ["an unclosed front matter", "my-post", "en", "---\ntitle: \"x\"\n"],
    ["a missing title", "my-post", "en", withLine("title", null)],
    ["an empty description", "my-post", "en", withLine("description", "description: \"\"")],
    ["a date in another format", "my-post", "en", withLine("date", "date: 2026/07/20")],
    ["an impossible date", "my-post", "en", withLine("date", "date: 2026-13-40")],
    ["tags that are not a list", "my-post", "en", withLine("tags", "tags: \"privacy\"")],
    ["a tag that is not a slug", "my-post", "en", withLine("tags", "tags: [\"Privacy\"]")],
    ["broken JSON", "my-post", "en", withLine("title", "title: \"unclosed")],
    ["an unknown key", "my-post", "en", withLine("tags", "tags: []\nauthor: \"me\"")],
    ["a key given twice", "my-post", "en", withLine("tags", "tags: []\ntitle: \"again\"")],
    ["a line that is no key", "my-post", "en", withLine("tags", "tags: []\n- stray")],
    ["a protocol-relative cover", "my-post", "en", withLine("tags", "tags: []\ncover: //example.com/c.png")],
    ["an http cover", "my-post", "en", withLine("tags", "tags: []\ncover: \"http://example.com/c.png\"")],
  ];
  for (const [name, slug, locale, text] of rejected) {
    it(`rejects ${name}`, () => {
      assert.throws(() => parser.parse(slug, locale, text), BlogPostFileError);
    });
  }
});

// The committed posts: each must parse, and each tag needs a label in every
// locale's messages, or TagList throws during the build.
describe("content/blog", () => {
  const posts = readdirSync(CONTENT_DIR).flatMap((slug) =>
    readdirSync(join(CONTENT_DIR, slug)).map((name) => ({slug, name})));
  const tagLabels = new Map(supportedLocales.map((locale) => {
    const messages = JSON.parse(readFileSync(join(MESSAGES_DIR, `${locale}.json`), "utf8")) as Record<string, Record<string, string>>;
    return [locale, messages["Tags"]];
  }));

  it("holds at least one post", () => {
    assert.ok(posts.length > 0);
  });

  for (const {slug, name} of posts) {
    it(`${slug}/${name} parses and every tag has a label in every locale`, () => {
      assert.match(name, /\.md$/);
      const text = readFileSync(join(CONTENT_DIR, slug, name), "utf8");
      const {meta, body} = parser.parse(slug, name.slice(0, -3), text);
      assert.ok(body.trim().length > 0, "the body is empty");
      for (const tag of meta.tags) {
        for (const [locale, labels] of tagLabels) {
          assert.ok(Object.hasOwn(labels, tag), `"Tags.${tag}" is missing from messages/${locale}.json`);
        }
      }
    });
  }
});
