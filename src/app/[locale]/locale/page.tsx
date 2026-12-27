import {use} from "react";
import type { Metadata } from "next";
import AppFooter from "@/presentation/app_components/app_footer";
import AppNav from "@/presentation/app_components/app_nav";
import SupportedLocales from "@/i18n/support_locales";
import LocaleButton from "@/app/[locale]/locale/components/locale_button";
import {useTranslations} from "next-intl";
import {getTranslations, setRequestLocale} from "next-intl/server";
import {CARD_CLASS, PAGE_TITLE_CLASS} from "@/presentation/app_components/app_styles";
import {AlternatesBuilder} from "@/i18n/alternates";

const alternatesBuilder = new AlternatesBuilder();

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: 'Locales'}); // Load translations for metadata

  return {
    title: t('title'),
    alternates: alternatesBuilder.buildAlternates(locale, '/locale'),
    // Pure UI chrome (a language-switcher) with no unique content of its own —
    // stays reachable and crawlable (follow: true) but shouldn't compete for
    // a search result. Same reasoning as thin blog-tag pages
    // (src/app/[locale]/blog/tag/[tag]/page.tsx); kept out of the sitemap too
    // (see src/app/sitemap.ts).
    robots: {index: false, follow: true},
  };
}

export default function Home({params}: Props) {
  setRequestLocale(use(params).locale);
  const t = useTranslations('Locales');
  return (
    <main className="relative mx-auto flex min-h-[calc(100dvh-2rem)] max-w-3xl flex-col sm:min-h-[calc(100dvh-4rem)] [&>*]:w-full">
      <AppNav/>
      <div className="mx-auto my-8 w-full max-w-md px-4">
        <h2 className={`mb-6 ${PAGE_TITLE_CLASS}`}>
          {t("title")}
        </h2>
        <div className={`${CARD_CLASS} flex flex-col gap-1 p-2`}>
          {Object.keys(SupportedLocales).map((key: string) => {
            const locale: SupportedLocales = SupportedLocales[key as keyof typeof SupportedLocales];
            return (<LocaleButton key={locale} locale={locale}/>);
          })}
        </div>
      </div>
      <AppFooter/>
    </main>
  );
}
