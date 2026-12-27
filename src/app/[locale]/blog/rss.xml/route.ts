import {getTranslations} from "next-intl/server";
import {routing} from "@/i18n/routing";
import {AlternatesBuilder} from "@/i18n/alternates";
import {SITE_URL} from "@/config/site";
import {blogRepository} from "@/domain/blog_repository";

// Written once by the build: the site is exported as static files.
export const dynamic = "force-static";

const alternatesBuilder = new AlternatesBuilder();

// Per-locale RSS feed at /[locale]/blog/rss.xml (en is prefix-free: /blog/rss.xml).
export function generateStaticParams() {
  return routing.locales.map((locale) => ({locale}));
}

class RssText {
  // Escape the five XML predefined entities for text nodes.
  esc(value: string): string {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  absolute(locale: string, pathname: string): string {
    return `${SITE_URL}${alternatesBuilder.localizedPath(locale, pathname)}`;
  }
}

const rssText = new RssText();

type RouteContext = {params: Promise<{locale: string}>};

export async function GET(_request: Request, {params}: RouteContext): Promise<Response> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: "Blog"});
  const posts = await blogRepository.getPostsForLocale(locale);

  const channelTitle = `${t("title")} · NovelGlide`;
  const channelLink = rssText.absolute(locale, "/blog");
  const feedUrl = rssText.absolute(locale, "/blog/rss.xml");

  const items = posts
    .map((post) => {
      const url = rssText.absolute(locale, `/blog/${post.slug}`);
      const pubDate = post.date ? new Date(post.date).toUTCString() : "";
      return [
        "    <item>",
        `      <title>${rssText.esc(post.title)}</title>`,
        `      <link>${url}</link>`,
        `      <guid isPermaLink="true">${url}</guid>`,
        pubDate ? `      <pubDate>${pubDate}</pubDate>` : "",
        post.description ? `      <description>${rssText.esc(post.description)}</description>` : "",
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${rssText.esc(channelTitle)}</title>
    <link>${channelLink}</link>
    <description>${rssText.esc(channelTitle)}</description>
    <language>${alternatesBuilder.toBcp47(locale)}</language>
    <atom:link href="${feedUrl}" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>`;

  // The exported file's headers come from public/_headers.
  return new Response(xml, {headers: {"Content-Type": "application/rss+xml; charset=utf-8"}});
}
