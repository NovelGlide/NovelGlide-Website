import type {Metadata} from "next";
import {getTranslations, setRequestLocale} from "next-intl/server";
import AppFooter from "@/presentation/app_components/app_footer";
import AppNav from "@/presentation/app_components/app_nav";
import TagList from "@/presentation/app_components/tag_list";
import BrowseByTopic from "@/presentation/app_components/browse_by_topic";
import {Link} from "@/i18n/navigation";
import {routing} from "@/i18n/routing";
import {AlternatesBuilder} from "@/i18n/alternates";
import {blogRepository} from "@/domain/blog_repository";
import {BlogDateFormatter} from "@/presentation/app_components/blog_date_formatter";

const alternatesBuilder = new AlternatesBuilder();
const blogDateFormatter = new BlogDateFormatter();

type Props = {
  params: Promise<{locale: string}>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({locale}));
}

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: "Blog"});

  return {
    title: t("title"),
    // The index exists in every locale → default availableLocales (all).
    alternates: {
      ...alternatesBuilder.buildAlternates(locale, "/blog"),
      // Advertise the per-locale RSS feed for autodiscovery.
      types: {"application/rss+xml": alternatesBuilder.localizedPath(locale, "/blog/rss.xml")},
    },
  };
}

export default async function BlogIndexPage({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);

  const t = await getTranslations({locale, namespace: "Blog"});
  const posts = await blogRepository.getPostsForLocale(locale);

  // Tag counts for the "Browse by topic" strip, most-used first.
  const tagCounts = (() => {
    const counts = new Map<string, number>();
    for (const post of posts) {
      for (const tag of post.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .map(([slug, count]) => ({slug, count}))
      .sort((a, b) => b.count - a.count || a.slug.localeCompare(b.slug));
  })();

  return (
    <main className="relative mx-auto flex min-h-[calc(100dvh-2rem)] max-w-3xl flex-col sm:min-h-[calc(100dvh-4rem)] [&>*]:w-full">
      <AppNav/>
      <div className="my-8">
        <h2 className="mb-6 text-2xl font-bold text-on-surface">{t("title")}</h2>

        <BrowseByTopic tags={tagCounts} locale={locale}/>

        {posts.length === 0 ? (
          <p className="text-on-surface-variant">{t("empty")}</p>
        ) : (
          <ul className="flex flex-col gap-6">
            {posts.map((post) => (
              <li
                key={post.slug}
                className="rounded-3xl bg-surface-container p-6 transition-colors hover:bg-surface-container-high"
              >
                <Link href={`/blog/${post.slug}`} className="group block">
                  <h3 className="text-xl font-bold text-on-surface group-hover:underline">
                    {post.title}
                  </h3>
                  {post.date && (
                    <time
                      dateTime={post.date}
                      className="mt-1 block text-sm text-on-surface-variant"
                    >
                      {blogDateFormatter.format(post.date)}
                    </time>
                  )}
                  {post.description && (
                    <p className="mt-2 leading-7 text-on-surface">
                      {post.description}
                    </p>
                  )}
                </Link>
                <TagList tags={post.tags} locale={locale}/>
              </li>
            ))}
          </ul>
        )}
      </div>
      <AppFooter/>
    </main>
  );
}
