import Image from "next/image";
import {useTranslations} from "next-intl";
import StoreButtons from "@/presentation/app_components/store_buttons";

// The store buttons once more before the footer, in the hero's accent colour.
export default function DownloadSection() {
  const t = useTranslations('AppHeader');
  return (
    <section className="mt-24 rounded-[2.5rem] bg-primary-container px-6 py-16 text-center md:mt-40 md:py-24">
      <Image
        className="mx-auto h-16 w-16 rounded-2xl md:h-20 md:w-20 md:rounded-3xl"
        src="/images/app_icon.png"
        alt="NovelGlide"
        width={80}
        height={80}
      />
      <h3 className="mt-6 text-3xl font-bold text-on-primary-container md:text-5xl">
        {t('title')}
      </h3>
      <p className="mx-auto mt-4 max-w-xl text-base text-on-primary-container md:text-lg">
        {t('description')}
      </p>
      <div className="mt-8 md:mt-10">
        <StoreButtons campaign="home-cta"/>
      </div>
    </section>
  );
}
