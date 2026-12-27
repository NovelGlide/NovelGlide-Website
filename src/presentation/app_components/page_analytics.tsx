'use client';

import {usePathname} from "next/navigation";
import GoogleAnalytics, {GoogleAnalyticsSwitch} from "@/presentation/app_components/google_analytics";

const googleAnalyticsSwitch = new GoogleAnalyticsSwitch();

// Pages no analytics may record. The deletion-result page carries a reader's
// request code (the page is not indexed and records no analytics). Matches with or
// without the locale prefix.
const UNTRACKED_PATH = /(^|\/)account\/delete\/status\/?$/;

// The layout's analytics, minus the untracked pages. Google's script stays in
// the tab once loaded, so it is also switched off in case a client-side
// navigation reaches an untracked page.
export default function PageAnalytics() {
  const pathname = usePathname();
  const untracked = UNTRACKED_PATH.test(pathname);
  if (untracked) {
    googleAnalyticsSwitch.disableGoogleAnalytics();
  }

  return untracked ? null : <GoogleAnalytics/>;
}
