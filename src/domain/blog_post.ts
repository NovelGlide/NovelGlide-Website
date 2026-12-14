// Locale-scoped metadata for one blog post (one article × one locale), read from
// `content/blog/<slug>/<locale>.md`. Files sharing a `slug` are translations of
// a single post.
export type BlogPostMeta = {
  slug: string;
  locale: string;
  title: string;
  description: string;
  date: string; // ISO date, YYYY-MM-DD.
  tags: string[];
  coverUrl: string | null; // Absolute URL; null when the post has no cover.
};

// One post file: its metadata and its Markdown body.
export type BlogPostFile = {
  meta: BlogPostMeta;
  body: string;
};
