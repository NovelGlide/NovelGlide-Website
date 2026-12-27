// Something a blog post's share card needs is missing. Thrown while the site is
// built, and fails the build.
export class OgCardError extends Error {
  constructor(detail: string) {
    super(`Can't draw the share card: ${detail}`);
    this.name = "OgCardError";
  }
}
