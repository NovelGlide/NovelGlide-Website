import {SITE_URL} from "../config/site.ts";
import type {BlogPostFile, BlogPostMeta} from "./blog_post.ts";
import {BlogPostFileError} from "./blog_post_file_error.ts";
import {supportedLocales} from "../i18n/support_locales.ts";

// The keys a post's front matter may hold. Every one but `cover` is required.
export enum BlogFrontMatterKey {
  Title = "title",
  Date = "date",
  Description = "description",
  Tags = "tags",
  Cover = "cover",
}

const FRONT_MATTER_FENCE = "---";
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Reads `content/blog/<slug>/<locale>.md`. The front matter is a YAML subset,
// one `key: value` per line: a value starting with `"` or `[` is JSON (a
// string or a list of strings), anything else is taken as written (the date).
// Anything else fails loudly, so a typo stops the build instead of a post.
export class BlogPostFileParser {
  parse(slug: string, locale: string, text: string): BlogPostFile {
    const path = `content/blog/${slug}/${locale}.md`;
    this.checkPath(path, slug, locale);
    const {fields, body} = this.splitFrontMatter(path, text);
    return {meta: this.toMeta(path, slug, locale, fields), body};
  }

  private checkPath(path: string, slug: string, locale: string): void {
    if (!SLUG_PATTERN.test(slug)) {
      throw new BlogPostFileError(path, "the folder name is not a slug (lowercase letters, digits and dashes)");
    }
    if (!supportedLocales.includes(locale)) {
      throw new BlogPostFileError(path, `"${locale}" is not one of ${supportedLocales.join(", ")}`);
    }
  }

  private splitFrontMatter(path: string, text: string): {fields: Map<string, unknown>; body: string} {
    const lines = text.replace(/^﻿/, "").split(/\r?\n/);
    const end = lines.indexOf(FRONT_MATTER_FENCE, 1);
    if (lines[0] !== FRONT_MATTER_FENCE || end < 0) {
      throw new BlogPostFileError(path, "the file must start with front matter between two --- lines");
    }
    const fields = new Map<string, unknown>();
    for (const line of lines.slice(1, end)) {
      this.readField(path, line, fields);
    }
    return {fields, body: lines.slice(end + 1).join("\n").trim() + "\n"};
  }

  private readField(path: string, line: string, fields: Map<string, unknown>): void {
    if (line.trim() === "") {
      return;
    }
    const match = /^([a-z]+):\s*(.*)$/.exec(line);
    if (!match) {
      throw new BlogPostFileError(path, `cannot read the front matter line "${line}"`);
    }
    const [, key, raw] = match;
    if (!Object.values(BlogFrontMatterKey).includes(key as BlogFrontMatterKey)) {
      throw new BlogPostFileError(path, `unknown front matter key "${key}"`);
    }
    if (fields.has(key)) {
      throw new BlogPostFileError(path, `"${key}" is given twice`);
    }
    fields.set(key, this.readValue(path, key, raw.trim()));
  }

  private readValue(path: string, key: string, raw: string): unknown {
    if (!raw.startsWith("\"") && !raw.startsWith("[")) {
      return raw;
    }
    try {
      return JSON.parse(raw) as unknown;
    } catch (_error) {
      throw new BlogPostFileError(path, `"${key}" is not a valid quoted string or list`);
    }
  }

  private toMeta(path: string, slug: string, locale: string, fields: Map<string, unknown>): BlogPostMeta {
    const date = this.requireText(path, fields, BlogFrontMatterKey.Date);
    if (!DATE_PATTERN.test(date) || Number.isNaN(Date.parse(date))) {
      throw new BlogPostFileError(path, `"date" must be a date written YYYY-MM-DD, not "${date}"`);
    }
    return {
      slug,
      locale,
      title: this.requireText(path, fields, BlogFrontMatterKey.Title),
      description: this.requireText(path, fields, BlogFrontMatterKey.Description),
      date,
      tags: this.requireTags(path, fields),
      coverUrl: this.readCover(path, fields),
    };
  }

  private requireText(path: string, fields: Map<string, unknown>, key: BlogFrontMatterKey): string {
    const value = fields.get(key);
    if (typeof value !== "string" || value.trim() === "") {
      throw new BlogPostFileError(path, `"${key}" is missing or empty`);
    }
    return value;
  }

  private requireTags(path: string, fields: Map<string, unknown>): string[] {
    const value = fields.get(BlogFrontMatterKey.Tags);
    const isSlugList = Array.isArray(value) &&
      value.every((tag) => typeof tag === "string" && SLUG_PATTERN.test(tag));
    if (!isSlugList) {
      throw new BlogPostFileError(path, "\"tags\" must be a list of tag slugs, such as [\"getting-started\"]");
    }
    return value as string[];
  }

  // A cover is a path under public/ (e.g. "/blog/<slug>/cover.png") or a full
  // https URL; the OG card and JSON-LD need it absolute.
  private readCover(path: string, fields: Map<string, unknown>): string | null {
    if (!fields.has(BlogFrontMatterKey.Cover)) {
      return null;
    }
    const cover = this.requireText(path, fields, BlogFrontMatterKey.Cover);
    if (cover.startsWith("/") && !cover.startsWith("//")) {
      return `${SITE_URL}${cover}`;
    }
    if (cover.startsWith("https://")) {
      return cover;
    }
    throw new BlogPostFileError(path, "\"cover\" must be a path starting with / or an https URL");
  }
}
