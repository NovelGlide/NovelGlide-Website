import {NextRequest} from "next/server.js";
import {AccountPath} from "../src/domain/account_paths.ts";
import {defaultLocale, supportedLocales} from "../src/i18n/support_locales.ts";

// Where the deletion pages used to live (until 2026-12-11), with and without a
// language prefix.
const movedPaths = new Map<string, string>([
  ["/delete-account", AccountPath.Home],
  ["/delete-account/status", AccountPath.DeletionStatus],
]);

const localePathPattern = new RegExp(`^(/(?:${supportedLocales.join("|")}))?(/.*)?$`);
const localeHomeDataPattern = new RegExp(`^/(?:${supportedLocales.join("|")})\\.txt$`);
const defaultLocaleDataPattern = new RegExp(`^/${defaultLocale}(/.+)?\\.txt$`);

// The built site's files. An interface, so a test can stand in for Cloudflare.
export interface AssetSource {
  fetch(request: Request): Promise<Response>;
}

export type LocaleMiddleware = (request: NextRequest) => Response;

// Answers a request with a file of the built site, or a redirect.
export class WebsiteRouter {
  private readonly _assets: AssetSource;
  private readonly _localeMiddleware: LocaleMiddleware;

  constructor(assets: AssetSource, localeMiddleware: LocaleMiddleware) {
    this._assets = assets;
    this._localeMiddleware = localeMiddleware;
  }

  async handleAsync(request: Request): Promise<Response> {
    const url = new URL(request.url);
    // Slashes are merged before anything reads the path: a redirect to
    // "//other.site" would leave this one.
    const path = url.pathname.replace(/\/{2,}/g, "/").replace(/(.)\/$/, "$1");
    if (path !== url.pathname) {
      return this.redirect(url, path, 308);
    }
    const [, prefix = "", pathname = ""] = localePathPattern.exec(path) ?? [];
    const movedPath = movedPaths.get(pathname);
    if (movedPath !== undefined) {
      return this.redirect(url, prefix + movedPath, 308);
    }
    if (/\.[a-z0-9]+$/i.test(path)) {
      const defaultLocaleData = defaultLocaleDataPattern.exec(path);
      if (defaultLocaleData !== null) {
        // Switching to the default language asks for "/en/blog"; the redirect
        // is what makes the browser show "/blog" instead.
        return this.redirect(url, `${defaultLocaleData[1] ?? "/index"}.txt`, 307);
      }
      return this.serveFileAsync(request, url, prefix, path);
    }
    return this.servePageAsync(request);
  }

  private async servePageAsync(request: Request): Promise<Response> {
    const decision = this._localeMiddleware(new NextRequest(request.url, {headers: request.headers}));
    if (decision.headers.has("location")) {
      return decision;
    }
    // Where Next's own server would look for the page: "/blog" is "/en/blog".
    const target = decision.headers.get("x-middleware-rewrite") ?? request.url;
    const page = await this._assets.fetch(new Request(target, request));
    const cookie = decision.headers.get("set-cookie");
    if (cookie === null) {
      return page;
    }
    const response = new Response(page.body, page);
    response.headers.append("set-cookie", cookie);
    return response;
  }

  // The page data a link click loads (.txt) and the feed. The default
  // language's are asked for without the prefix they are stored under.
  private serveFileAsync(request: Request, url: URL, prefix: string, pathname: string): Promise<Response> {
    const isPageFile = pathname.endsWith(".txt") || pathname.endsWith("/rss.xml");
    if (!isPageFile || prefix !== "" || localeHomeDataPattern.test(pathname)) {
      return this._assets.fetch(request);
    }
    const target = new URL(url);
    target.pathname = pathname === "/index.txt" ? `/${defaultLocale}.txt` : `/${defaultLocale}${pathname}`;
    return this._assets.fetch(new Request(target, request));
  }

  private redirect(url: URL, pathname: string, status: 307 | 308): Response {
    const target = new URL(url);
    target.pathname = pathname;
    return new Response(null, {status, headers: {location: target.href}});
  }
}
