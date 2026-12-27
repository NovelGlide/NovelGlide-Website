import assert from "node:assert/strict";
import {describe, it} from "node:test";
import {type AssetSource, WebsiteRouter} from "../worker/website_router.ts";

const ORIGIN = "https://site.example";

// Answers with the path it was asked for, in place of Cloudflare's files.
class FakeAssetSource implements AssetSource {
  fetch(request: Request): Promise<Response> {
    return Promise.resolve(new Response(new URL(request.url).pathname));
  }
}

function buildRouter(decision = new Response(null)) {
  return new WebsiteRouter(new FakeAssetSource(), () => decision);
}

async function readLocationAsync(path: string): Promise<string | null> {
  const response = await buildRouter().handleAsync(new Request(ORIGIN + path));
  assert.equal(response.status, 308, path);
  return response.headers.get("location");
}

describe("WebsiteRouter", () => {
  it("sends the old deletion addresses to the account pages, in the same language", async () => {
    assert.equal(await readLocationAsync("/delete-account"), `${ORIGIN}/account`);
    assert.equal(await readLocationAsync("/ja/delete-account"), `${ORIGIN}/ja/account`);
    assert.equal(await readLocationAsync("/delete-account/status"), `${ORIGIN}/account/delete/status`);
    assert.equal(await readLocationAsync("/zh-tw/delete-account/status?a=1"), `${ORIGIN}/zh-tw/account/delete/status?a=1`);
  });

  it("drops a trailing slash and merges doubled ones, keeping the query", async () => {
    assert.equal(await readLocationAsync("/contact/"), `${ORIGIN}/contact`);
    assert.equal(await readLocationAsync("/ja/?a=1"), `${ORIGIN}/ja?a=1`);
    assert.equal(await readLocationAsync("/ja//blog///x/"), `${ORIGIN}/ja/blog/x`);
  });

  it("never redirects to another site", async () => {
    const paths = ["//evil.example", "//evil.example/", "///evil.example//x/", "/en//evil.example/x", "/ja//evil.example"];
    for (const path of paths) {
      const location = await readLocationAsync(path);
      assert.equal(new URL(location ?? "", ORIGIN).origin, ORIGIN, path);
    }
  });

  it("finds the default language's page data and feed under its prefix", async () => {
    const servedPaths = new Map([
      ["/index.txt", "/en.txt"],
      ["/blog.txt", "/en/blog.txt"],
      ["/blog/rss.xml", "/en/blog/rss.xml"],
      ["/ja.txt", "/ja.txt"],
      ["/ja/blog.txt", "/ja/blog.txt"],
      ["/zh-tw/blog/rss.xml", "/zh-tw/blog/rss.xml"],
      ["/blog/some-post/reader-en.png", "/blog/some-post/reader-en.png"],
    ]);
    for (const [path, servedPath] of servedPaths) {
      const response = await buildRouter().handleAsync(new Request(ORIGIN + path));
      assert.equal(await response.text(), servedPath, path);
    }
  });

  it("takes the default language's prefix off a language switch", async () => {
    const targets = new Map([
      ["/en.txt?_rsc=1", "/index.txt?_rsc=1"],
      ["/en/blog.txt?_rsc=1", "/blog.txt?_rsc=1"],
    ]);
    for (const [path, target] of targets) {
      const response = await buildRouter().handleAsync(new Request(ORIGIN + path));
      assert.equal(response.status, 307, path);
      assert.equal(response.headers.get("location"), ORIGIN + target);
    }
  });

  it("serves the page the language rules name, with their cookie", async () => {
    const decision = new Response(null, {headers: {
      "x-middleware-rewrite": `${ORIGIN}/en/blog`,
      "set-cookie": "NEXT_LOCALE=en",
    }});
    const response = await buildRouter(decision).handleAsync(new Request(`${ORIGIN}/blog`));
    assert.equal(await response.text(), "/en/blog");
    assert.equal(response.headers.get("set-cookie"), "NEXT_LOCALE=en");
  });

  it("passes on a redirect to another language", async () => {
    const decision = Response.redirect(`${ORIGIN}/ja`, 307);
    assert.equal(await buildRouter(decision).handleAsync(new Request(`${ORIGIN}/`)), decision);
  });
});
