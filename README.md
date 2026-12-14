# NovelGlide-Website

The website for [NovelGlide](https://novelglide.kai-wu.net), an EPUB reader app:
the home page, blog, privacy policy, contact form and account pages. Built with
Next.js (App Router), React and next-intl, and hosted on Vercel.

## Develop

```bash
npm ci
npm run dev      # http://localhost:3000
npm test
npm run lint
npm run build
```

The account pages and the contact form need public Firebase settings from the
environment; without them they show a "not set up" notice.

## Deploy

A push to `main` deploys to production through GitHub Actions
(`.github/workflows/deploy.yml`) once the tests and lint pass. Every pull
request from this repository gets a preview deployment.

## Content

- Blog posts are Markdown files in `content/blog/<slug>/<locale>.md`.
- The privacy policy and terms of use are published from
  [NovelGlide-CDN](https://github.com/NovelGlide/NovelGlide-CDN); this site only
  renders them.
