import {getTranslations} from "next-intl/server";
import {Link} from "@/i18n/navigation";

// A "Browse by topic" strip on the blog index: one pill per tag that has a post
// in this locale, linking to its tag hub, with a post count. A clean tag list —
// deliberately NOT a weighted tag cloud (dated, and meaningless at this scale).
// Tags without a label are skipped here (TagList already fails the build loudly
// on a missing label, so this doesn't need to re-enforce it).
export default async function BrowseByTopic({
  tags,
  locale,
}: Readonly<{tags: {slug: string; count: number}[]; locale: string}>) {
  if (tags.length === 0) {
    return null;
  }

  const tBlog = await getTranslations({locale, namespace: "Blog"});
  const tTags = await getTranslations({locale, namespace: "Tags"});
  const labelled = tags.filter((tag) => tTags.has(tag.slug));
  if (labelled.length === 0) {
    return null;
  }

  return (
    <section className="mb-8">
      <h3 className="mb-3 text-sm font-semibold text-on-surface-variant">
        {tBlog("browseByTopic")}
      </h3>
      <ul className="flex flex-wrap gap-2">
        {labelled.map((tag) => (
          <li key={tag.slug}>
            <Link
              href={`/blog/tag/${tag.slug}`}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-outline-variant px-3 text-sm text-on-surface-variant transition-colors hover:bg-on-surface/5"
            >
              {tTags(tag.slug)}{" "}
              <span className="text-on-surface-variant">({tag.count})</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
