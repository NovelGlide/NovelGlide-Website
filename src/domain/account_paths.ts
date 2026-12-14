// The account pages' un-prefixed paths; callers add the locale
// (AlternatesBuilder.localizedPath). The account page is one page (Kai,
// 2026-12-11): signed out it signs in, signed in it shows the account, signing
// out and the deletion section. The deletion result page needs no sign-in and
// stays its own page, since the app opens it with the request code.
export enum AccountPath {
  Home = "/account",
  DeletionStatus = "/account/delete/status",
}
