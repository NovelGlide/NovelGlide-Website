import createMiddleware from 'next-intl/middleware';
import {routing} from './i18n/routing.ts';

// The language rules, for `next dev` and for the Worker that serves the built
// site (worker/index.ts). The Worker's bundler doesn't know the `@/` alias, so
// this file and what it imports use relative paths.
export default createMiddleware(routing);

export const config = {
  // Match all pathnames except for API routes, Next.js internals, the /images
  // public assets, and files with an extension (e.g. favicon.ico, *.png).
  matcher: '/((?!api|_next|images|.*\\..*).*)',
};
