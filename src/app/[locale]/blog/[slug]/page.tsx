import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {getTranslations, setRequestLocale} from "next-intl/server";
import {ArrowLeft} from "lucide-react";
import AppFooter from "@/presentation/app_components/app_footer";
import AppNav from "@/presentation/app_components/app_nav";
import TagList from "@/presentation/app_components/tag_list";
import MarkdownViewer from "@/presentation/markdown_viewer/markdown_viewer";
import {Link} from "@/i18n/navigation";
import {AlternatesBuilder} from "@/i18n/alternates";
import {SITE_URL} from "@/config/site";
import {JsonLd, LinkedData} from "@/presentation/app_components/json_ld";
import {blogRepository} from "@/domain/blog_repository";
import {BlogDateFormatter} from "@/presentation/app_components/blog_date_formatter";

const linkedData = new LinkedData();

const alternatesBuilder = new AlternatesBuilder();
const blogDateFormatter = new BlogDateFormatter();

// Every post is built from its file; a slug with no file is a 404, never a
// render at request time.
export const dynamicParams = false;

type Props = {
  params: Promise<{locale: string; slug: string}>;
};

// One entry per published row → only real translations get a page (the
// no-duplicate-content mechanism).
export async function generateStaticParams() {
  const posts = await blogRepository.getPublishedPosts();
  return posts.map((post) => ({locale: post.locale, slug: post.slug}));
}

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale, slug} = await params;
  const locales = await blogRepository.getTranslationLocales(slug);
  const post = await blogRepository.getPost(slug, locale);

  if (!post) {
    return {};
  }

  // hreflang lists ONLY the locales that actually have this post (+ x-default).
  const alternates = alternatesBuilder.buildAlternates(locale, `/blog/${slug}`, locales);

  // og:image / twitter:image come from the co-located opengraph-image route
  // (cover-if-present, else a generated title card).
  return {
    title: post.title,
    description: post.description,
    alternates,
    openGraph: {
      type: "article",
      title: post.title,
      description: post.description,
      publishedTime: post.date || undefined,
      url: alternates.canonical,
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
    },
  };
}

export default async function BlogPostPage({params}: Props) {
  const {locale, slug} = await params;
  setRequestLocale(locale);

  const post = await blogRepository.getPost(slug, locale);
  if (!post) {
    notFound();
  }

  const markdown = await blogRepository.getPostMarkdown(slug, locale);
  const tBlog = await getTranslations({locale, namespace: "Blog"});

  const canonicalPath = alternatesBuilder.localizedPath(locale, `/blog/${slug}`);
  const breadcrumb = linkedData.breadcrumbLd([
    {name: "NovelGlide", url: `${SITE_URL}${alternatesBuilder.localizedPath(locale, "")}`},
    {name: tBlog("title"), url: `${SITE_URL}${alternatesBuilder.localizedPath(locale, "/blog")}`},
    {name: post.title, url: `${SITE_URL}${canonicalPath}`},
  ]);

  return (
    <main className="relative mx-auto flex min-h-[calc(100dvh-2rem)] max-w-3xl flex-col sm:min-h-[calc(100dvh-4rem)] [&>*]:w-full">
      <JsonLd data={linkedData.blogPostingLd(post, canonicalPath)}/>
      <JsonLd data={breadcrumb}/>
      <AppNav/>
      <article className="my-8">
        <Link
          href="/blog"
          className="mb-6 inline-flex items-center gap-1 text-sm text-on-surface-variant transition-colors hover:text-on-surface"
        >
          <ArrowLeft className="h-4 w-4"/>
          {tBlog("back")}
        </Link>
        <header className="mb-8">
          <h1 className="text-3xl font-bold">{post.title}</h1>
          {post.date && (
            <time
              dateTime={post.date}
              className="mt-2 block text-sm text-on-surface-variant"
            >
              {blogDateFormatter.format(post.date)}
            </time>
          )}
          <TagList tags={post.tags} locale={locale}/>
        </header>
        <MarkdownViewer content={markdown}/>
      </article>
      <AppFooter/>
    </main>
  );
}
