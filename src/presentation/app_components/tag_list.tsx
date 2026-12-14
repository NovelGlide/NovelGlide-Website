import {getTranslations} from "next-intl/server";
import {Link} from "@/i18n/navigation";
import {MissingTagLabelError} from "@/domain/missing_tag_label_error";

// Renders tag pills. Tags are stored as language-neutral slugs in the post's
// front matter; the display label comes from the `Tags` message namespace per locale.
// A slug with no mapping is a HARD ERROR — it throws during SSG so the build
// fails loudly instead of silently shipping a raw slug (add the label to the
// `Tags` namespace in every messages/<locale>.json to fix). test/blog_posts.test.ts
// catches it earlier, on the PR.
export default async function TagList({
  tags,
  locale,
}: Readonly<{
  tags: string[];
  locale: string;
}>) {
  if (tags.length === 0) {
    return null;
  }

  const t = await getTranslations({locale, namespace: "Tags"});

  for (const slug of tags) {
    if (!t.has(slug)) {
      throw new MissingTagLabelError(slug, locale);
    }
  }

  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {tags.map((slug) => (
        <li key={slug}>
          <Link
            href={`/blog/tag/${slug}`}
            className="inline-flex h-8 items-center rounded-lg border border-outline-variant px-3 text-xs text-on-surface-variant transition-colors hover:bg-on-surface/5"
          >
            {t(slug)}
          </Link>
        </li>
      ))}
    </ul>
  );
}
