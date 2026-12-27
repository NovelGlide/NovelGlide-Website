import assert from "node:assert/strict";
import {join} from "node:path";
import {before, describe, it} from "node:test";
import {build} from "esbuild";

// The language rules are next-intl's, and it only loads in a bundle, so these
// cases run against the bundled Worker rather than its sources.

const ORIGIN = "https://site.example";
const WORKER_ENTRY = join(import.meta.dirname, "..", "worker", "index.ts");

interface Worker {
  fetch(request: Request): Promise<Response>;
}
type WorkerModule = {
  default: new (context: object, env: object) => Worker;
};

// Echoes the path it was asked for, in place of Cloudflare's files.
const fakeAssets = {
  fetch: (request: Request) => Promise.resolve(new Response(new URL(request.url).pathname)),
};

async function loadWorkerAsync(): Promise<Worker> {
  const result = await build({
    entryPoints: [WORKER_ENTRY],
    bundle: true,
    write: false,
    format: "esm",
    // As wrangler bundles it.
    conditions: ["workerd", "worker", "browser"],
    define: {__dirname: '""', "process.env.NODE_ENV": '"production"'},
    logLevel: "error",
    plugins: [{
      name: "cloudflare-workers",
      setup(plugin) {
        plugin.onResolve({filter: /^cloudflare:workers$/}, ({path}) => ({path, namespace: "fake"}));
        plugin.onLoad({filter: /.*/, namespace: "fake"}, () => ({
          contents: "export class WorkerEntrypoint { constructor(context, env) { this.env = env; } }",
        }));
      },
    }],
  });
  const code = Buffer.from(result.outputFiles[0].contents).toString("base64");
  const workerModule = await import(`data:text/javascript;base64,${code}`) as WorkerModule;
  return new workerModule.default({}, {assets: fakeAssets});
}

type LanguageCase = {
  path: string;
  // What the visitor chose before, and what the browser prefers.
  cookie?: string;
  accept: string;
  // A background request, which never changes the stored language.
  isBackground?: boolean;
  status: number;
  // The file served, or the address redirected to.
  target: string;
  storedLanguage?: string;
};

const LANGUAGE_CASES: LanguageCase[] = [
  {path: "/", accept: "en", status: 200, target: "/en"},
  {path: "/", accept: "ja", status: 307, target: "/ja"},
  {path: "/", accept: "yue", status: 307, target: "/zh-tw"},
  {path: "/", cookie: "ja", accept: "en", status: 307, target: "/ja"},
  {path: "/", cookie: "xx", accept: "ja", status: 307, target: "/ja", storedLanguage: "ja"},
  {path: "/ja", accept: "en", status: 200, target: "/ja", storedLanguage: "ja"},
  {path: "/ja", accept: "en", isBackground: true, status: 200, target: "/ja"},
  {path: "/ja", accept: "ja", status: 200, target: "/ja"},
  {path: "/ja", cookie: "en", accept: "en", status: 200, target: "/ja", storedLanguage: "ja"},
  {path: "/ja", cookie: "ja", accept: "ja", status: 200, target: "/ja"},
  {path: "/JA", accept: "en", status: 307, target: "/ja", storedLanguage: "ja"},
  {path: "/jax", accept: "en", status: 200, target: "/en/jax"},
  {path: "/en", cookie: "ja", accept: "ja", status: 307, target: "/", storedLanguage: "en"},
  {path: "/en/blog", accept: "ja", status: 307, target: "/blog", storedLanguage: "en"},
  {path: "/blog?utm_source=x", cookie: "ja", accept: "en", status: 307, target: "/ja/blog?utm_source=x"},
  {path: "/no-such", accept: "en", status: 200, target: "/en/no-such"},
  {path: "/ja/no-such", accept: "en", status: 200, target: "/ja/no-such", storedLanguage: "ja"},
  {path: "/api/x", accept: "ja", status: 307, target: "/ja/api/x"},
  {path: "/%5Cevil.example", accept: "ja", status: 200, target: "/%5Cevil.example"},
  {path: "/delete-account", cookie: "ja", accept: "en", status: 308, target: "/account"},
  {path: "/ja/delete-account", accept: "en", status: 308, target: "/ja/account"},
  {path: "/en/delete-account", accept: "en", status: 308, target: "/en/account"},
  {path: "/contact/", accept: "en", status: 308, target: "/contact"},
  {path: "/blog/", cookie: "ja", accept: "en", status: 308, target: "/blog"},
  {path: "/ja/", accept: "en", status: 308, target: "/ja"},
  {path: "/zh-tw/blog/rss.xml", accept: "en", status: 200, target: "/zh-tw/blog/rss.xml"},
  {path: "//evil.example", accept: "ja", status: 308, target: "/evil.example"},
  {path: "//evil.example/", accept: "en", status: 308, target: "/evil.example"},
  {path: "///evil.example//x/", cookie: "ja", accept: "en", status: 308, target: "/evil.example/x"},
  {path: "/en//evil.example/x", accept: "en", status: 308, target: "/en/evil.example/x"},
  {path: "/ja//evil.example", accept: "en", status: 308, target: "/ja/evil.example"},
];

function buildRequest({path, cookie, accept, isBackground}: LanguageCase): Request {
  const headers = new Headers({"accept-language": accept});
  if (cookie !== undefined) {
    headers.set("cookie", `NEXT_LOCALE=${cookie}`);
  }
  if (isBackground === true) {
    headers.set("sec-fetch-dest", "empty");
  }
  return new Request(ORIGIN + path, {headers});
}

describe("the bundled Worker", () => {
  let worker: Worker;
  before(async () => {
    worker = await loadWorkerAsync();
  });

  for (const languageCase of LANGUAGE_CASES) {
    const {path, cookie = "none", accept, isBackground = false, status, target, storedLanguage} = languageCase;
    const kind = isBackground ? "background " : "";
    it(`answers a ${kind}request for ${path} (cookie ${cookie}, browser ${accept}) with ${target}`, async () => {
      const response = await worker.fetch(buildRequest(languageCase));
      const location = response.headers.get("location");
      assert.equal(response.status, status);
      assert.equal(location === null ? await response.text() : new URL(location, ORIGIN).href.replace(ORIGIN, ""), target);
      assert.equal(/NEXT_LOCALE=([^;]+)/.exec(response.headers.get("set-cookie") ?? "")?.[1], storedLanguage);
    });
  }

  it("answers a request that has a body", async () => {
    const response = await worker.fetch(new Request(`${ORIGIN}/contact`, {method: "POST", body: "a=1"}));
    assert.equal(await response.text(), "/en/contact");
  });
});
