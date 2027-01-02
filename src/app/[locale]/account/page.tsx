import type {Metadata} from "next";
import {getTranslations, setRequestLocale} from "next-intl/server";
import AppFooter from "@/presentation/app_components/app_footer";
import AppNav from "@/presentation/app_components/app_nav";
import AccountPanel from "@/presentation/account_deletion/account_panel";
import {AccountPath} from "@/domain/account_paths";
import {AlternatesBuilder} from "@/i18n/alternates";
import {PAGE_TITLE_CLASS} from "@/presentation/app_components/app_styles";

const alternatesBuilder = new AlternatesBuilder();

type Props = {
  params: Promise<{locale: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale} = await params;
  const t = await getTranslations({locale, namespace: "Account"});

  return {
    title: t("title"),
    // Indexed: the stores link here as the place to delete an account.
    alternates: alternatesBuilder.buildAlternates(locale, AccountPath.Home),
  };
}

export default async function AccountPage({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations({locale, namespace: "Account"});

  return (
    <main className="relative mx-auto flex min-h-[calc(100dvh-2rem)] max-w-3xl flex-col sm:min-h-[calc(100dvh-4rem)] [&>*]:w-full">
      <AppNav/>
      <div className="mx-auto my-8 max-w-xl px-4">
        <h2 className={`mb-6 ${PAGE_TITLE_CLASS}`}>{t("title")}</h2>
        <AccountPanel/>
      </div>
      <AppFooter hasSocialCard={false}/>
    </main>
  );
}
