import type {ReactNode} from "react";
import {FaFacebook, FaThreads, FaYoutube} from "react-icons/fa6";
import {useTranslations} from "next-intl";
import Image from "next/image";
import {FACEBOOK_URL, INSTAGRAM_URL, THREADS_URL, YOUTUBE_URL} from "@/config/site";
import {CARD_CLASS, LIGHT_BUTTON_CLASS} from "@/presentation/app_components/app_styles";

interface SocialAccount {
  readonly name: string;
  readonly url: string;
  // In the platform's own colours.
  readonly icon: ReactNode;
}

// Also the organization's `sameAs` profiles in the structured data.
export const SOCIAL_ACCOUNTS: readonly SocialAccount[] = [
  {
    name: "YouTube",
    url: YOUTUBE_URL,
    icon: <FaYoutube size={18} color="#ff0033" aria-hidden="true"/>,
  },
  {
    name: "Instagram",
    url: INSTAGRAM_URL,
    // Instagram's own file: its gradient is a picture, which no SVG fill can match.
    icon: <Image src="/images/instagram.png" alt="" width={16} height={16} className="mx-px"/>,
  },
  {
    name: "Threads",
    url: THREADS_URL,
    icon: <FaThreads size={18} color="#000000" aria-hidden="true"/>,
  },
  {
    name: "Facebook",
    url: FACEBOOK_URL,
    icon: <FaFacebook size={18} color="#0866ff" aria-hidden="true"/>,
  },
];

// The invitation to follow NovelGlide, above the footer's links. The buttons go
// in two columns, or in one row where the page is wide (the home page).
export default function SocialCard() {
  const t = useTranslations('Social');
  return (
    <section className="@container mt-16">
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
                {account.icon}
                {account.name}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
