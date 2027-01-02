import type {Metadata} from "next";
import {getTranslations, setRequestLocale} from "next-intl/server";
import AppFooter from "@/presentation/app_components/app_footer";
import AppNav from "@/presentation/app_components/app_nav";
import DeletionStatusPanel from "@/presentation/account_deletion/deletion_status_panel";
import {DELETION_STATUS_PATH} from "@/domain/deletion_request_status";
import {AlternatesBuilder} from "@/i18n/alternates";

const alternatesBuilder = new AlternatesBuilder();

type Props = {
  params: Promise<{locale: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: "AccountDeletionStatus"});

  return {
    title: t("title"),
    alternates: alternatesBuilder.buildAlternates(locale, DELETION_STATUS_PATH),
    // Never indexed, even after launch: a result link is private to one reader.
    // Kept out of the sitemap, and analytics skip this path (page_analytics.tsx).
    robots: {index: false, follow: false},
    // Only the origin, never the path. Not "no-referrer": the Firebase web API
    // key only works for requests whose Referer is this site, so with no
    // Referer at all Remote Config and App Check answer 403 and no status can
    // be read. The request code sits after "#", which no Referer ever carries.
    referrer: "strict-origin",
  };
}

export default async function DeletionStatusPage({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations({locale, namespace: "AccountDeletionStatus"});

  return (
    <main className="relative mx-auto flex min-h-[calc(100dvh-2rem)] max-w-3xl flex-col sm:min-h-[calc(100dvh-4rem)] [&>*]:w-full">
      <AppNav/>
      <div className="mx-auto my-8 max-w-xl px-4">
        <h2 className="mb-6 text-3xl font-bold">{t("title")}</h2>
        <DeletionStatusPanel/>
      </div>
      <AppFooter hasSocialCard={false}/>
    </main>
  );
}
