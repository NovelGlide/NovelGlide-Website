import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

// The deletion pages moved under /account (2026-12-11): the account page holds
// the deletion section. The old paths, linked from nowhere public yet, still
// lead there; a result link's "#<code>" survives a redirect. With and without
// the locale prefix.
const MOVED_ACCOUNT_PATHS: {source: string; destination: string}[] = [
  {source: "/delete-account/status", destination: "/account/delete/status"},
  {source: "/delete-account", destination: "/account"},
];

const nextConfig: NextConfig = {
  // The blog's OG image renders on request and reads the post files then;
  // file tracing cannot follow a directory listing, so ship them with it.
  outputFileTracingIncludes: {
    "/**/*": ["./content/blog/**/*.md"],
  },
  redirects: () => Promise.resolve(MOVED_ACCOUNT_PATHS.flatMap(({source, destination}) => [
    {source, destination, permanent: true},
    {source: `/:locale(zh-tw|zh-cn|ja|en)${source}`, destination: `/:locale${destination}`, permanent: true},
  ])),
  env: {
    // Which backend the account pages call: only a Vercel production build
    // reaches production; previews and local builds call staging
    // (src/config/account_deletion_config.ts).
    NEXT_PUBLIC_API_ENVIRONMENT: process.env.VERCEL_ENV === "production" ? "production" : "staging",
  },
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);
