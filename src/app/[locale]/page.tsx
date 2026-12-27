import {use} from "react";
import type { Metadata } from "next";
import {setRequestLocale} from "next-intl/server";
import HeaderSection from "@/app/app_sections/header_section";
import AppNav from "@/presentation/app_components/app_nav";
import FeatureSection from "@/app/app_sections/feature_section";
import DownloadSection from "@/app/app_sections/download_section";
import AppFooter from "@/presentation/app_components/app_footer";
import {JsonLd, LinkedData} from "@/presentation/app_components/json_ld";
import {AlternatesBuilder} from "@/i18n/alternates";

const linkedData = new LinkedData();

const alternatesBuilder = new AlternatesBuilder();

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;

  return {
    alternates: alternatesBuilder.buildAlternates(locale, ''),
  };
}

export default function Home({params}: Props) {
  setRequestLocale(use(params).locale);
  return (
    <main className="relative mx-auto flex min-h-[calc(100dvh-2rem)] max-w-6xl flex-col sm:min-h-[calc(100dvh-4rem)] [&>*]:w-full">
      <JsonLd data={linkedData.mobileAppLd()} />
      <AppNav />
      <HeaderSection />
      <FeatureSection/>
      <DownloadSection/>
      <AppFooter/>
    </main>
  );
}
