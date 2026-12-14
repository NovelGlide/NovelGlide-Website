// A markdown document could not be fetched: the server answered with an HTTP error.
export class MarkdownFetchError extends Error {
  constructor(url: string, statusText: string) {
    super(`Failed to fetch markdown from ${url}: ${statusText}`);
  }
}
