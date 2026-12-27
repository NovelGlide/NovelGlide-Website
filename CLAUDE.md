# CLAUDE.md

## What This Is

NovelGlide's public marketing + privacy site — the human-facing web
presence for the NovelGlide EPUB reader app (the app itself lives in its own
repository). Next.js 15 (App Router) + React 19
+ next-intl, hosted on **Cloudflare Workers at `https://novelglide.kai-wu.net`**.

**The store listings' privacy-policy URL points at this site** (the
page here), not at any CDN or raw markdown host. That indirection is
deliberate — see §Privacy Content Is Not In This Repo: the content source
behind the page can move without ever touching a store setting.

## Deploy

**Push to `main` → GitHub Actions deploys to production on Cloudflare
Workers** (`.github/workflows/deploy.yml`); there is no manual deploy step. A
deploy waits for the tests, lint and type checks, then builds on the runner and
uploads with the `cf` CLI (not `wrangler`; Kai, 2026-12-27). A PR goes down the
same path to one preview address that every PR shares, behind Cloudflare Access.

- **The site is static files.** `next build` exports to `out/`
  (`output: "export"`, production builds only), and Cloudflare serves them.
  Nothing of Next.js runs on the server, so a page can't read a request, and a
  file that has to be made (OG cards, RSS, sitemap) is made by the build.
- **`worker/` is the small Worker in front**: languages (the site's own
  `src/middleware.ts`), the old `/delete-account` addresses, slashes. What it
  imports from `src/` uses relative paths, as its bundler doesn't know `@/`.
  It is an npm workspace of its own because `cf` won't run in a folder whose
  `package.json` lists Next.js. `cf` bundles through `wrangler`, so both are
  installed.
- **The address** is a Custom Domain of the Worker (`domains` in
  `worker/cloudflare.config.ts`), so Cloudflare keeps its DNS record and
  certificate. The workflow never touches it; after changing `domains`, someone
  with access to the zone runs `npx cf workers triggers deploy` in `worker/`.
- **Pictures**: `next/image` can't resize in an export, so
  `tool/build_images.ts` writes every PNG in `public/` as WebP in each width of
  `src/config/image_widths.ts`. Add pictures as PNG (a test checks it).
- **Response headers** are in `public/_headers`, not in Next's config.
- **Never print or post the preview address**: this repo and its logs are
  public, and a preview build holds an App Check debug token. The workflow
  stops when Access doesn't guard the address.
- **Build settings** are secrets of the GitHub environments `production` and
  `preview`, listed at the top of the workflow. Only a build with
  `SITE_ENV=production` calls the production backend. A PR from a fork gets
  no secrets, so it runs the checks alone.

- `npm run dev` — local dev server (`next dev --turbopack`, port 3000).
- `npm run build` — `next build --turbopack`, then the pictures; the site is in
  `out/`. Sitemap + robots are **native routes** (`src/app/sitemap.ts` /
  `robots.ts`).
- `npx cf dev` in `worker/` — the built `out/` behind the Worker, as in
  production.
- `npm run typecheck` — the site and `worker/`.
- `npm run lint` — eslint, with the shared `@kai-tw/eslint-config` (§Code style).
- `npm test` — unit tests under `test/`, run by Node's built-in runner with
  `--experimental-transform-types` (no test framework; enums need the
  transform, which type stripping alone can't do). A module a test loads
  imports with a relative path and its `.ts` extension, never the `@/` alias.

## Privacy Content Is Not In This Repo (the load-bearing quirk)

The privacy-policy page does **not** bundle its own markdown. It fetches
the document **client-side from the R2 CDN** at render time:

```
src/app/privacy-policy/privacy_policy_content.tsx   ('use client')
  → manualUrlBuilder.getManualUrl('privacy-policy', locale)   // builds the R2 URL
  → httpRepository.fetchMarkdownAsync(url)                 // plain fetch() + .text()
  → MarkdownViewer                                         // react-markdown render
```

The fetched URL is
`https://novelglide-cdn.kai-wu.net/privacy-policy/<resourceLocale>.md`
(Cloudflare R2 + custom domain). Consequences a contributor must know:

- **The markdown content lives in the CDN repo, not here.** It is
  authored under `cdn-resources/privacy-policy/` in
  [NovelGlide-CDN](https://github.com/NovelGlide/NovelGlide-CDN) and
  published to R2 by that repo's `publish-content.yml` GitHub Action. The app and this website **share** the same R2-hosted
  documents. To change the privacy text, edit it there — editing
  anything in *this* repo will not change what the page shows.
- **Locale → resource-file mapping.** This site's locales are
  `en` / `zh-tw` / `zh-cn` / `ja` (next-intl; see
  `src/i18n/support_locales.ts`). The R2 files use richer BCP-47 tags,
  so `ManualUrlBuilder.mapToResourceLocale` maps `zh-tw → zh-Hant-TW` and
  `zh-cn → zh-Hans-CN`; `en` / `ja` pass through unchanged. The R2 file
  set must carry every mapped tag or that locale shows the error state.
- **CORS-gated.** This is a browser-side cross-origin fetch, so R2 must
  allow this site's origin (`https://novelglide.kai-wu.net` + localhost
  for dev). R2 echoes the matched `Origin` with `vary: Origin`. If the
  origin is not in R2's allowed list, the fetch fails CORS and the page
  renders `ErrorComponent`.
- **No fallback.** If R2 is unreachable or CORS is misconfigured, the
  page shows `ErrorComponent` — there is no bundled copy to fall back to.
  `fetchMarkdown` throws on a non-`ok` response; the content component's
  `.catch` surfaces the error state.

`messages/{en,ja,zh-cn,zh-tw}.json` (the next-intl catalogs) **are**
in-repo — but they hold only the site's **UI chrome** strings (nav,
headings, the word "Privacy Policy"), never the privacy document itself.
Don't confuse the two.

## Static-Resource Host Topology

NovelGlide's online static resources span **three hosts**, which are easy
to confuse:

| Host | Platform | Role |
|---|---|---|
| `novelglide.kai-wu.net` | Cloudflare Workers (**this repo**) | human-facing marketing + privacy page; the store privacy URL points here |
| `novelglide-cdn.kai-wu.net` | Cloudflare R2 | app + this site fetch shared content (privacy docs, OPDS catalog, brand fonts) from here |
| `novelglide.github.io` | GitHub Pages | legacy shared-content host — **being retired** (content migrated to R2) |

So this site is the **presentation** of the privacy policy; R2 is its
**content source**; the store setting points at this site and never has
to change when the content source moves.

## Blog (Markdown in this repo — the one indexable content surface)

Unlike the privacy page (client-fetched CSR, SEO doesn't matter), the **blog
is server-rendered for SEO** — its whole reason to exist is promotion. Posts
are **Markdown files in this repo** and every blog page is static HTML built
with the site (no ISR, no runtime fetch): a post goes live when its file
reaches `main`.

Posts are written in Kai's own voice: read `docs/blog-writing-style.md`
before writing or editing one.

- **One file per (article × locale):** `content/blog/<slug>/<locale>.md`. The
  folder name is the language-neutral slug (the translation key); the file
  name is the locale (en/ja/zh-tw/zh-cn). Files sharing a folder are
  translations of ONE post. Front matter, one `key: value` per line (a value
  that starts with `"` or `[` is JSON):

  ```
  ---
  title: "…"
  date: 2026-07-20
  description: "…"          # meta / OG / listing
  tags: ["getting-started"]
  cover: /blog/<slug>/cover.png   # optional; a path under public/ or https URL
  ---
  ```

  The body is Markdown rendered through the shared `MarkdownViewer`
  (react-markdown + GFM). Images go in `public/blog/<slug>/`. Parsing is
  `BlogPostFileParser`; a malformed file (unknown key, bad date, missing
  field) **throws and fails the build**. There are no drafts: an unmerged
  branch is a draft.
- **No duplicate content.** `generateStaticParams` emits one page per file →
  only real translations get a URL (`dynamicParams = false`, so any other slug
  is a 404). Each post's hreflang lists exactly the locales that have it;
  canonical is self-referential (never cross-canonical translations).
  `localePrefix: 'as-needed'` keeps `en` prefix-free. Posts sort by date,
  newest first, then by slug descending.
- **Tags = slugs + a fail-loud label mapping.** The display label comes from
  the `Tags` namespace in `messages/<locale>.json`. **Every tag slug MUST have
  a `Tags.<slug>` entry in all four `messages/*.json`**: `test/blog_posts.test.ts`
  fails the PR otherwise, and `TagList` throws during SSG as a backstop.
- **SEO surfaces.** `app/sitemap.ts` + `app/robots.ts` (native, reuse
  `BlogRepository`, per-URL hreflang), per-locale RSS at
  `/[locale]/blog/rss.xml`, and generated OG cards via
  `[slug]/opengraph-image.tsx` (cover-if-present else a title card; CJK titles
  load a per-locale Noto subset). The build draws the cards, and fails when a
  font or cover can't be read.

## Contact Form (backend-backed, write-only)

`/contact` replaces Facebook DM as the way to reach us. The page asks the
backend callable `getForm` what the form holds (the fields, their order, titles,
descriptions, options and limits, in the page's language), draws it, checks the
answers with `src/domain/contact_message.ts`, then calls `submitFeedback`. Both
go through `firebaseClientData`, the same client the account pages use. The
backend stores the message, and keeps the sender's name and email, when given,
apart from it and deletes them a year later. There is no API route, cron job or
secret on this site for it. The app's feedback page sends to `submitFeedback` too.

- **The form is data.** No field, option or label is written in this repo; a
  change to the form takes no deploy here. `messages/*.json` holds only what is
  around the fields (the buttons, the sent and failed notices, "Optional").
  `src/domain/contact_form_definition.ts` reads the definition: a field of a type
  it doesn't know fails the whole form, so a new type ships here first. A text
  field of more than 200 characters is a box of several lines with a count.
- **States.** A skeleton while it loads, a notice while offline (it loads by
  itself on reconnect), and an error with a retry button. There is no built-in
  copy of the form to fall back to.
- **Config.** The form needs the same public Firebase settings as the account
  pages (`account_deletion_config.ts`); without them the page shows only its
  "not set up" notice. Staging and production follow
  `NEXT_PUBLIC_API_ENVIRONMENT`, as the account pages do.
- **App Check.** Loading the form starts it, so opening the page contacts
  reCAPTCHA Enterprise. Sending takes a limited-use App Check token of its own
  (`limitedUseAppCheckToken`), because the backend spends the token it accepts;
  it also allows an address 5 messages an hour.
- **Failures.** An email that fails the check gets a line under its field. A
  failed send has only three messages: fields refused (`E632`), no connection,
  and "try later" for everything else (App Check, the rate limit, the backend),
  so the page reveals nothing about the checks.
- **Logs never carry the sender's name, email or message.**

## Structure

Loosely mirrors the app's clean-architecture layering. Locale is **path-based**
(`src/app/[locale]/…`, next-intl `localePrefix: 'as-needed'`, so `en` is
prefix-free) — next-intl remembers the language a visitor chose in the `NEXT_LOCALE` cookie.

- `src/app/[locale]/` — App Router pages (home, `privacy-policy/`, `blog/`, `contact/`, `account/`) +
  the root layout. `sitemap.ts` / `robots.ts` sit at `src/app/`.
- `src/domain/` + `src/data/` — repositories (`http_repository` for the R2
  markdown fetch, `blog_repository` for the posts in `content/blog/`, and the account,
  contact and deletion ones). Each is a class that takes its data source in
  the constructor and exports one shared instance beside it
  (`export const httpRepository = new HttpRepository(new HttpRepositoryData())`).
  Callers import the instance; the shared one keeps state that must live once
  per page or process (the parsed blog posts, the Firebase client).
- `src/presentation/` — shared components (nav, footer, markdown viewer,
  tag list, loading / error states).
- `src/i18n/` — next-intl routing (`routing.ts`, `navigation.ts`,
  `request.ts`, `support_locales.ts`) + `alternates.ts` (the canonical /
  hreflang builder) + `manual_url_builder.ts` (R2 URL builder). `middleware.ts` is
  in `src/`.
- `src/config/site.ts` — the canonical production origin (`SITE_URL`).
- `docs/` — notes the code can't carry (`blog-writing-style.md`).
- `content/blog/` — the blog posts (§Blog).
- `messages/` — next-intl catalogs: UI chrome **and** the `Tags` label mapping
  (§Blog). Never the privacy / blog document bodies.

## Code style (shared lint)

`eslint.config.mjs` spreads `kaiTw.configs.next` from `@kai-tw/eslint-config`
(pinned by tag in `package.json`; the config files stay on the Next rules
only). Changing a shared rule means changing
that package and bumping the tag. What it asks for here:

- **Functions live in classes made with `new`.** No top-level function in `src/`
  except what Next or React names: a PascalCase component, a route handler
  (`GET`, `POST`), `generateMetadata`, a page's default export. One class per
  file. A class a Next `page` / `route` / `sitemap` file needs is declared in
  that file and not exported (those files can export only what Next knows).
  State that has to be one per page lives in a field of a class whose shared
  instance is exported beside it (`firebaseClientData`, `appleSignInData`).
- **Async functions end in `Async`**, a component or a Next-named function
  excepted. **Enums, not string unions or `as const` tables**, so a closed
  set of strings is an `enum` with PascalCase members.
- **Complexity: a warning past 15, an error past 25.** A component hands each
  branch of its JSX to a small component; a long `switch` or `||` chain moves
  to a method.
- **Warnings fail too.** Since 0.7.0 the naming and shape rules (the
  function-form rules, `prefer-enum`, no top-level function, one class per
  file) are warnings, and `npm run lint` passes `--max-warnings 0`, so a
  warning fails the lint and CI just as an error does.
- **No lint suppression comments** (the config ignores inline directives).
- **Names an outside API fixes** (Google and Apple payloads,
  analytics query keys, `NEXT_PUBLIC_*`) are listed in `foreignPropertyNames` in
  `eslint.config.mjs`; add a name there, with the API that owns it, instead of
  renaming it.
- **`test/`** is exempt from the top-level-function rule (a test file's helpers
  sit beside its tests), and `node:test`'s `test`, `describe` and `it` may go
  unawaited.

## What This Is Not

- **Not where privacy-policy content is authored** — that is
  NovelGlide-CDN's `cdn-resources/privacy-policy/`, published to R2. This repo only
  *renders* it.
- **Not the app** — the EPUB reader lives in its own repository. This is
  the marketing/legal web surface only.
- **Not a CMS for privacy** — privacy content is plain markdown fetched from
  R2; there is no authoring UI for it here. (The **blog** is Markdown files in
  this repo — see §Blog — a separate, server-rendered surface.)
