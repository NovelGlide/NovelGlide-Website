import type {MetadataRoute} from "next";
import {routing} from "@/i18n/routing";
import {AlternatesBuilder} from "@/i18n/alternates";
import {SITE_URL} from "@/config/site";
import type {BlogPostMeta} from "@/domain/blog_post";
import {blogRepository} from "@/domain/blog_repository";

// Written once by the build: the site is exported as static files.
export const dynamic = "force-static";

const alternatesBuilder = new AlternatesBuilder();

// Dynamic sitemap (replaces next-sitemap): reuses BlogRepository so blog posts
// are listed, and emits native hreflang alternates per URL. Built with the site.

// "/locale" (the language-switcher page) is deliberately excluded — pure UI
// chrome with no unique content, and noindex'd in its own metadata (see
// src/app/[locale]/locale/page.tsx) for the same reason the sitemap
// shouldn't be telling Google to crawl it either.
const STATIC_PATHS = ["", "/blog", "/privacy-policy", "/terms-of-use", "/contact", "/download", "/account"];

// Tag hub pages — only (locale, tag) with >= 2 posts are indexable (thinner tag
// pages are noindex, see the tag route), so only those enter the sitemap. Keep
// this threshold in sync with MIN_TAG_POSTS in the tag route.
const TAG_MIN_POSTS = 2;

class SitemapEntries {
  // Static pages exist in every locale.
  listStaticEntries(): MetadataRoute.Sitemap {
    const allLocales = [...routing.locales];
    const entries: MetadataRoute.Sitemap = [];
    for (const path of STATIC_PATHS) {
      for (const locale of allLocales) {
        entries.push(this.entry(locale, path, allLocales));
      }
    }
    return entries;
  }

  // Blog posts — only the locales that actually have each slug get a URL, and
  // each post's hreflang set lists exactly those translations (no phantom pages).
  listPostEntries(posts: BlogPostMeta[]): MetadataRoute.Sitemap {
    const localesBySlug = new Map<string, string[]>();
    for (const post of posts) {
      const locales = localesBySlug.get(post.slug) ?? [];
      locales.push(post.locale);
      localesBySlug.set(post.slug, locales);
    }
    return posts.map((post) => {
      const locales = localesBySlug.get(post.slug) ?? [post.locale];
      return this.entry(post.locale, `/blog/${post.slug}`, locales, post.date || undefined);
    });
  }

  // Tag hub pages, each listing the locales where the tag is indexable.
  listTagEntries(posts: BlogPostMeta[]): MetadataRoute.Sitemap {
    const indexable = this.listIndexableTags(posts);
    const localesByTag = new Map<string, string[]>();
    for (const {locale, tag} of indexable) {
      localesByTag.set(tag, [...(localesByTag.get(tag) ?? []), locale]);
    }
    return indexable.map(({locale, tag}) =>
      this.entry(locale, `/blog/tag/${tag}`, localesByTag.get(tag) ?? [locale]));
  }

  // The (locale, tag) pairs with enough posts to be indexed.
  private listIndexableTags(posts: BlogPostMeta[]): {locale: string; tag: string}[] {
    const countByLocaleTag = new Map<string, number>();
    for (const post of posts) {
      for (const tag of post.tags) {
        const key = `${post.locale}\t${tag}`;
        countByLocaleTag.set(key, (countByLocaleTag.get(key) ?? 0) + 1);
      }
    }
    const indexable: {locale: string; tag: string}[] = [];
    for (const [key, count] of countByLocaleTag) {
      if (count >= TAG_MIN_POSTS) {
        const [locale, tag] = key.split("\t");
        indexable.push({locale, tag});
      }
    }
    return indexable;
  }

  // One <url> entry per (locale, path). `availableLocales` scopes the hreflang set
  // (all locales for static pages; only real translations for a blog post).
  private entry(
    locale: string,
    path: string,
    availableLocales: string[],
    lastModified?: string,
  ): MetadataRoute.Sitemap[number] {
    const alt = alternatesBuilder.buildAlternates(locale, path, availableLocales);
    const languages: Record<string, string> = {};
    for (const [hreflang, relative] of Object.entries(alt.languages)) {
      languages[hreflang] = `${SITE_URL}${relative}`;
    }
    return {
      url: `${SITE_URL}${alt.canonical}`,
      lastModified,
      alternates: {languages},
    };
  }
}

const sitemapEntries = new SitemapEntries();

export default async function sitemapAsync(): Promise<MetadataRoute.Sitemap> {
  const posts = await blogRepository.getPublishedPosts();
  return [
    ...sitemapEntries.listStaticEntries(),
    ...sitemapEntries.listPostEntries(posts),
    ...sitemapEntries.listTagEntries(posts),
  ];
}
