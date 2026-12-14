import {readdirSync, readFileSync} from "node:fs";
import {join} from "node:path";
import type {BlogPostFile, BlogPostMeta} from "../domain/blog_post.ts";
import {BlogPostFileParser} from "../domain/blog_post_file_parser.ts";

const MARKDOWN_EXTENSION = ".md";

// Reads the posts committed under content/blog/<slug>/<locale>.md. They are read
// once per process, at build time: every blog page is static, so a post goes
// live by merging its file. A malformed file throws and fails the build.
export default class BlogRepositoryData {
  private readonly contentDir: string;
  private readonly parser: BlogPostFileParser;
  private files: BlogPostFile[] | null = null;

  constructor(contentDir: string, parser: BlogPostFileParser) {
    this.contentDir = contentDir;
    this.parser = parser;
  }

  // Every post file, Date-descending. Posts of one day go by slug, descending,
  // so the order never depends on the file system.
  private listFiles(): BlogPostFile[] {
    this.files ??= this.readAllFiles().sort((a, b) =>
      b.meta.date.localeCompare(a.meta.date) || b.meta.slug.localeCompare(a.meta.slug));
    return this.files;
  }

  private readAllFiles(): BlogPostFile[] {
    const files: BlogPostFile[] = [];
    for (const slug of this.listDirectory(this.contentDir)) {
      for (const name of this.listDirectory(join(this.contentDir, slug))) {
        if (name.endsWith(MARKDOWN_EXTENSION)) {
          const locale = name.slice(0, -MARKDOWN_EXTENSION.length);
          const text = readFileSync(join(this.contentDir, slug, name), "utf8");
          files.push(this.parser.parse(slug, locale, text));
        }
      }
    }
    return files;
  }

  private listDirectory(path: string): string[] {
    return readdirSync(path, {withFileTypes: true})
      .filter((entry) => !entry.name.startsWith("."))
      .map((entry) => entry.name)
      .sort();
  }

  private listMetas(): BlogPostMeta[] {
    return this.listFiles().map((file) => file.meta);
  }

  getPublishedPostsAsync(): Promise<BlogPostMeta[]> {
    return Promise.resolve(this.listMetas());
  }

  getPostsForLocaleAsync(locale: string): Promise<BlogPostMeta[]> {
    return Promise.resolve(this.listMetas().filter((post) => post.locale === locale));
  }

  getPostAsync(slug: string, locale: string): Promise<BlogPostMeta | null> {
    return Promise.resolve(this.findFile(slug, locale)?.meta ?? null);
  }

  getTranslationLocalesAsync(slug: string): Promise<string[]> {
    return Promise.resolve(this.listMetas().filter((post) => post.slug === slug).map((post) => post.locale));
  }

  // Posts for one locale that carry `tag`, Date-descending.
  getPostsByTagAsync(tag: string, locale: string): Promise<BlogPostMeta[]> {
    return Promise.resolve(this.listMetas().filter((post) => post.locale === locale && post.tags.includes(tag)));
  }

  // Every (locale, tag) pair with at least one post, for static params.
  getTagLocalePairsAsync(): Promise<{locale: string; tag: string}[]> {
    const seen = new Set<string>();
    const pairs: {locale: string; tag: string}[] = [];
    for (const post of this.listMetas()) {
      for (const tag of post.tags) {
        const key = `${post.locale} ${tag}`;
        if (!seen.has(key)) {
          seen.add(key);
          pairs.push({locale: post.locale, tag});
        }
      }
    }
    return Promise.resolve(pairs);
  }

  // Locales that have at least one post carrying `tag` (the hreflang set).
  getLocalesForTagAsync(tag: string): Promise<string[]> {
    const locales = new Set<string>();
    for (const post of this.listMetas()) {
      if (post.tags.includes(tag)) {
        locales.add(post.locale);
      }
    }
    return Promise.resolve([...locales]);
  }

  getPostMarkdownAsync(slug: string, locale: string): Promise<string> {
    return Promise.resolve(this.findFile(slug, locale)?.body ?? "");
  }

  private findFile(slug: string, locale: string): BlogPostFile | undefined {
    return this.listFiles().find((file) => file.meta.slug === slug && file.meta.locale === locale);
  }
}
