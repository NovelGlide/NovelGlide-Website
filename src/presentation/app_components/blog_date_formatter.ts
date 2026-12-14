export class BlogDateFormatter {
  // Locale-agnostic date formatting keeps prerender deterministic.
  format(date: string): string {
    if (!date) {
      return "";
    }
    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime())
      ? date
      : parsed.toISOString().slice(0, 10);
  }
}
