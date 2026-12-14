import {join} from "node:path";
import BlogRepositoryData from "@/data/blog_repository_data";
import type {BlogPostMeta} from "@/domain/blog_post";
import {BlogPostFileParser} from "@/domain/blog_post_file_parser";

// Facade over the blog posts committed under content/blog/ (mirrors
// HttpRepository). The single shared instance reads the files once per build.
export default class BlogRepository {
  private readonly data: BlogRepositoryData;

  constructor(data: BlogRepositoryData) {
    this.data = data;
  }

  // Every post, all locales, Date-descending.
  getPublishedPosts(): Promise<BlogPostMeta[]> {
    return this.data.getPublishedPostsAsync();
  }

  // Posts for one locale only — the listing does NOT fall back to other
  // locales, keeping each locale's index coherent (no duplicate content).
  getPostsForLocale(locale: string): Promise<BlogPostMeta[]> {
    return this.data.getPostsForLocaleAsync(locale);
  }

  // The one post matching both slug and locale, or null.
  getPost(slug: string, locale: string): Promise<BlogPostMeta | null> {
    return this.data.getPostAsync(slug, locale);
  }

  // Locales that have this slug (hreflang + static params).
  getTranslationLocales(slug: string): Promise<string[]> {
    return this.data.getTranslationLocalesAsync(slug);
  }

  // The post's Markdown body, without its front matter.
  getPostMarkdown(slug: string, locale: string): Promise<string> {
    return this.data.getPostMarkdownAsync(slug, locale);
  }

  // Posts for one locale carrying `tag` (Date-descending) — the tag page.
  getPostsByTag(tag: string, locale: string): Promise<BlogPostMeta[]> {
    return this.data.getPostsByTagAsync(tag, locale);
  }

  // Every (locale, tag) pair that has a post — tag-page static params.
  getTagLocalePairs(): Promise<{locale: string; tag: string}[]> {
    return this.data.getTagLocalePairsAsync();
  }

  // Locales that have a post for this tag — a tag page's hreflang set.
  getLocalesForTag(tag: string): Promise<string[]> {
    return this.data.getLocalesForTagAsync(tag);
  }
}

// The one shared instance the app uses.
export const blogRepository = new BlogRepository(
  new BlogRepositoryData(join(process.cwd(), "content", "blog"), new BlogPostFileParser()),
);
