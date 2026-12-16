'use client';

import {Analytics} from "@vercel/analytics/next";
import {SpeedInsights} from "@vercel/speed-insights/next";
import {usePathname} from "next/navigation";
import GoogleAnalytics, {GoogleAnalyticsSwitch} from "@/presentation/app_components/google_analytics";

const googleAnalyticsSwitch = new GoogleAnalyticsSwitch();

// Pages no analytics may record. The deletion-result page carries a reader's
// request code (the page is not indexed and records no analytics). Matches with or
// without the locale prefix.
const UNTRACKED_PATH = /(^|\/)account\/delete\/status\/?$/;

class UntrackedPaths {
  isUntracked(url: string): boolean {
    try {
      return UNTRACKED_PATH.test(new URL(url, "https://placeholder.invalid").pathname);
    } catch (_error) {
      return false;
    }
  }
}

const untrackedPaths = new UntrackedPaths();

// The layout's analytics, minus the untracked pages. Vercel's scripts are
// loaded once per tab, so their events are also dropped by URL in case a
// client-side navigation reaches an untracked page.
export default function PageAnalytics() {
  const pathname = usePathname();
  const untracked = UNTRACKED_PATH.test(pathname);
  if (untracked) {
    googleAnalyticsSwitch.disableGoogleAnalytics();
  }

  return (
    <>
      <Analytics beforeSend={(event) => (untrackedPaths.isUntracked(event.url) ? null : event)}/>
      <SpeedInsights beforeSend={(event) => (untrackedPaths.isUntracked(event.url) ? null : event)}/>
      {!untracked && <GoogleAnalytics/>}
    </>
  );
}
