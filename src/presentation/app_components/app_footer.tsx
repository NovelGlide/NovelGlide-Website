import NavLink from "./nav-link";
import { useTranslations } from "next-intl";
import SocialCard from "@/presentation/app_components/social_card";

// The account pages leave the social card out: someone signing in or deleting an
// account is there for that alone.
export default function AppFooter({
  hasSocialCard = true,
}: Readonly<{hasSocialCard?: boolean}>) {
  const t = useTranslations('General');
  const tLocale = useTranslations('Locales');
  const tAccount = useTranslations('Account');

  return (
    <footer className="mt-auto pb-8 text-center">
      {hasSocialCard && <SocialCard/>}
      <div className="mt-8 flex flex-wrap justify-center gap-x-4 gap-y-2 text-sm text-on-surface-variant [&_a:hover]:underline">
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
      </div>
      <p className="mt-4 text-sm text-on-surface-variant">
        &copy; 2025~2027 NovelGlide. All rights reserved.
      </p>
    </footer>
  );
}