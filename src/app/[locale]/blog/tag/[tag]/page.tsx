import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {getTranslations, setRequestLocale} from "next-intl/server";
import AppFooter from "@/presentation/app_components/app_footer";
import AppNav from "@/presentation/app_components/app_nav";
import TagList from "@/presentation/app_components/tag_list";
import {Link} from "@/i18n/navigation";
import {AlternatesBuilder} from "@/i18n/alternates";
import {blogRepository} from "@/domain/blog_repository";
import {BlogDateFormatter} from "@/presentation/app_components/blog_date_formatter";

const alternatesBuilder = new AlternatesBuilder();
const blogDateFormatter = new BlogDateFormatter();

// Every tag page is built from the post files; any other tag is a 404.
export const dynamicParams = false;

// A tag page with fewer posts than this is noindex: it nearly duplicates the
// single post it lists, so we don't want it competing in search. It still
// renders and is reachable (tag pills link to it) — just not indexed.
// Keep in sync with TAG_MIN_POSTS in src/app/sitemap.ts.
const MIN_TAG_POSTS = 2;

type Props = {
  params: Promise<{locale: string; tag: string}>;
};

// One page per (locale, tag) that actually has a published post.
export async function generateStaticParams() {
  return blogRepository.getTagLocalePairs();
}

class TagLabels {
  // The tag's display label for this locale, or null when the slug has no label
  // (an unknown tag → the page 404s rather than showing a raw slug).
  async tagLabelAsync(locale: string, tag: string): Promise<string | null> {
    const t = await getTranslations({locale, namespace: "Tags"});
    return t.has(tag) ? t(tag) : null;
  }
}

const tagLabels = new TagLabels();

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale, tag} = await params;
  const label = await tagLabels.tagLabelAsync(locale, tag);
  if (!label) {
    return {robots: {index: false, follow: false}};
  }

  const [tBlog, posts, localesForTag] = await Promise.all([
    getTranslations({locale, namespace: "Blog"}),
    blogRepository.getPostsByTag(tag, locale),
    blogRepository.getLocalesForTag(tag),
  ]);

  return {
    title: tBlog("taggedTitle", {tag: label}),
    alternates: alternatesBuilder.buildAlternates(locale, `/blog/tag/${tag}`, localesForTag),
    // Thin tag pages stay out of the index but still pass link equity through.
    robots: posts.length < MIN_TAG_POSTS ? {index: false, follow: true} : undefined,
  };
}

export default async function BlogTagPage({params}: Props) {
  const {locale, tag} = await params;
  setRequestLocale(locale);

  const label = await tagLabels.tagLabelAsync(locale, tag);
  const posts = label ? await blogRepository.getPostsByTag(tag, locale) : [];
  if (!label || posts.length === 0) {
    notFound();
  }

  const tBlog = await getTranslations({locale, namespace: "Blog"});

  return (
    <main className="relative mx-auto flex min-h-[calc(100dvh-2rem)] max-w-3xl flex-col sm:min-h-[calc(100dvh-4rem)] [&>*]:w-full">
      <AppNav/>
      <div className="my-8">
        <Link
          href="/blog"
          className="text-sm text-on-surface-variant transition-colors hover:text-on-surface"
        >
          ← {tBlog("back")}
        </Link>
        <h2 className="mt-4 mb-6 text-2xl font-bold text-on-surface">
          {tBlog("taggedTitle", {tag: label})}
        </h2>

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
      </div>
      <AppFooter/>
    </main>
  );
}
