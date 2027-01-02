import type {IconType} from "react-icons";
import {FaFacebook, FaInstagram, FaThreads, FaYoutube} from "react-icons/fa6";
import {useTranslations} from "next-intl";
import {FACEBOOK_URL, INSTAGRAM_URL, THREADS_URL, YOUTUBE_URL} from "@/config/site";
import {CARD_CLASS, LIGHT_BUTTON_CLASS} from "@/presentation/app_components/app_styles";

interface SocialAccount {
  readonly name: string;
  readonly url: string;
  readonly icon: IconType;
  // The platform's own colour for its icon.
  readonly iconFill: string;
}

const INSTAGRAM_GRADIENT_ID = "instagram-gradient";

// Also the organization's `sameAs` profiles in the structured data.
export const SOCIAL_ACCOUNTS: readonly SocialAccount[] = [
  {name: "YouTube", url: YOUTUBE_URL, icon: FaYoutube, iconFill: "#ff0000"},
  {name: "Instagram", url: INSTAGRAM_URL, icon: FaInstagram, iconFill: `url(#${INSTAGRAM_GRADIENT_ID})`},
  {name: "Threads", url: THREADS_URL, icon: FaThreads, iconFill: "#000000"},
  {name: "Facebook", url: FACEBOOK_URL, icon: FaFacebook, iconFill: "#0866ff"},
];

// Instagram's icon is a gradient, which an SVG fill can only refer to by id. The
// SVG that holds it has no size rather than `display: none`, which would stop
// some browsers from drawing the gradient.
function InstagramGradient() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <radialGradient id={INSTAGRAM_GRADIENT_ID} cx="0.3" cy="1.07" r="1.1">
          <stop offset="0.05" stopColor="#fdd060"/>
          <stop offset="0.42" stopColor="#fd5949"/>
          <stop offset="0.62" stopColor="#d6249f"/>
          <stop offset="1" stopColor="#285aeb"/>
        </radialGradient>
      </defs>
    </svg>
  );
}

// The invitation to follow NovelGlide, above the footer's links. The buttons go
// in two columns, or in one row where the page is wide (the home page).
export default function SocialCard() {
  const t = useTranslations('Social');
  return (
    <section className="@container mt-16">
      <InstagramGradient/>
      <div className={`${CARD_CLASS} flex flex-col items-center gap-6 px-6 py-8 text-center md:flex-row md:justify-between md:px-8 md:text-start`}>
        <div>
          <h2 className="text-xl font-bold text-on-surface">{t('title')}</h2>
          <p className="mt-2 text-sm text-balance [word-break:auto-phrase] text-on-surface-variant">{t('description')}</p>
        </div>
        <ul className="grid w-full shrink-0 grid-cols-2 gap-2 md:w-auto @4xl:grid-cols-4">
          {SOCIAL_ACCOUNTS.map((account) => (
            <li key={account.name}>
              <a
                href={account.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`${LIGHT_BUTTON_CLASS} w-full px-4!`}
              >
                <account.icon size={18} fill={account.iconFill} aria-hidden="true"/>
                {account.name}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
