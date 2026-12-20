import NavLink from "./nav-link";
import { useTranslations } from "next-intl";
import {FACEBOOK_URL, INSTAGRAM_URL, THREADS_URL} from "@/config/site";

export default function AppFooter() {
  const t = useTranslations('General');
  const tLocale = useTranslations('Locales');
  const tAccount = useTranslations('Account');

  return (
    <footer className="mt-auto py-8 text-center">
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm text-on-surface-variant [&_a:hover]:underline">
        <NavLink href="/locale" exact aria-label={tLocale('title')}>
          {tLocale('title')}
        </NavLink>
        <NavLink
          href="/privacy-policy"
          exact
          aria-label={t('privacyPolicy')}
        >
          {t('privacyPolicy')}
        </NavLink>
        <NavLink
          href="/terms-of-use"
          exact
          aria-label={t('termsOfUse')}
        >
          {t('termsOfUse')}
        </NavLink>
        <NavLink
          href="/contact"
          exact
          aria-label={t('contactUs')}
        >
          {t('contactUs')}
        </NavLink>
        <NavLink
          href="/account"
          aria-label={tAccount('title')}
        >
          {tAccount('title')}
        </NavLink>
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
          Instagram
        </a>
        <a href={THREADS_URL} target="_blank" rel="noopener noreferrer">
          Threads
        </a>
        <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer">
          Facebook
        </a>
      </div>
      <p className="mt-4 text-sm text-on-surface-variant">
        &copy; 2025~2026 NovelGlide. All rights reserved.
      </p>
    </footer>
  );
}