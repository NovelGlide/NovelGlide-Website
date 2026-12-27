import {use} from "react";
import type { Metadata } from "next";
import AppFooter from "@/presentation/app_components/app_footer";
import AppNav from "@/presentation/app_components/app_nav";
import ManualDocumentContent from "@/presentation/app_components/manual_document_content";
import {getTranslations, setRequestLocale} from "next-intl/server";
import {AlternatesBuilder} from "@/i18n/alternates";

const alternatesBuilder = new AlternatesBuilder();

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: 'General'}); // Load translations for metadata

  return {
    title: t('privacyPolicy'),
    alternates: alternatesBuilder.buildAlternates(locale, '/privacy-policy'),
  };
}

export default function Home({params}: Props) {
  setRequestLocale(use(params).locale);
  return (
    <main className="relative mx-auto flex min-h-[calc(100dvh-2rem)] max-w-3xl flex-col sm:min-h-[calc(100dvh-4rem)] [&>*]:w-full">
      <AppNav/>
      <div className="my-8">
        <ManualDocumentContent folder="privacy-policy"/>
      </div>
      <AppFooter/>
    </main>
  );
}
