// A blog tag slug has no `Tags.<slug>` label in the messages of a locale. The
// build fails with it rather than shipping a raw slug.
export class MissingTagLabelError extends Error {
  constructor(slug: string, locale: string) {
    super(
      `[blog] Missing tag label for slug "${slug}" (locale "${locale}"). ` +
        `Add "Tags.${slug}" to every messages/<locale>.json.`,
    );
  }
}
