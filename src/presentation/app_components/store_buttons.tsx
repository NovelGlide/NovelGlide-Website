import {FaApple, FaGooglePlay} from "react-icons/fa6";
import {FILLED_BUTTON_CLASS} from "@/presentation/app_components/app_styles";

// Both store links, side by side — the robust "show both, let the user pick"
// pattern (no unreliable UA redirect, no third-party smart-link tracker). Reused
// on the home hero and the /download page so the URLs live in one place.
export const APP_STORE_URL =
  "https://apps.apple.com/tw/app/novelglide/id6748090356";
export const PLAY_BASE =
  "https://play.google.com/store/apps/details?id=com.kai_wu.novelglide";

export class StoreLinks {
  // Google Play install-referrer carries UTM so nav/page-driven installs are
  // attributable in Play Console (App Store uses App Analytics web referrers, so
  // its link needs no tag). `campaign` distinguishes where the click came from.
  playUrl(campaign: string): string {
    const referrer = new URLSearchParams({
      utm_source: "website",
      utm_medium: "web",
      utm_campaign: campaign,
    }).toString();
    return `${PLAY_BASE}&referrer=${encodeURIComponent(referrer)}`;
  }
}

const storeLinks = new StoreLinks();

// The app's FilledButton, a size up.
const buttonClass = `${FILLED_BUTTON_CLASS} h-12 gap-3 px-6 text-base`;

export default function StoreButtons({
  campaign,
}: Readonly<{campaign: string}>) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <a href={APP_STORE_URL} className={buttonClass}>
        <FaApple size={22}/> App Store
      </a>
      <a href={storeLinks.playUrl(campaign)} className={buttonClass}>
        <FaGooglePlay size={20}/> Google Play
      </a>
    </div>
  );
}
