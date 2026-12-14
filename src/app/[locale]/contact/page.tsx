import type {Metadata} from "next";
import {getTranslations, setRequestLocale} from "next-intl/server";
import AppFooter from "@/presentation/app_components/app_footer";
import AppNav from "@/presentation/app_components/app_nav";
import ContactForm from "@/presentation/contact/contact_form";
import {AlternatesBuilder} from "@/i18n/alternates";

const alternatesBuilder = new AlternatesBuilder();

type Props = {
  params: Promise<{locale: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: "General"});

  return {
    title: t("contactUs"),
    alternates: alternatesBuilder.buildAlternates(locale, "/contact"),
  };
}

export default async function ContactPage({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations({locale, namespace: "General"});

  return (
    <main className="relative mx-auto flex min-h-[calc(100dvh-2rem)] max-w-3xl flex-col sm:min-h-[calc(100dvh-4rem)] [&>*]:w-full">
      <AppNav/>
      <div className="mx-auto my-8 max-w-xl">
        <h2 className="mb-6 text-2xl font-bold text-on-surface">{t("contactUs")}</h2>
        <ContactForm/>
      </div>
      <AppFooter/>
    </main>
  );
}
