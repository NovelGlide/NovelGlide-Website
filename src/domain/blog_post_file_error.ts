// A blog post file under content/blog/ is malformed. The build fails with it
// rather than shipping a post with missing or wrong metadata.
export class BlogPostFileError extends Error {
  constructor(path: string, reason: string) {
    super(`[blog] ${path}: ${reason}`);
  }
}
