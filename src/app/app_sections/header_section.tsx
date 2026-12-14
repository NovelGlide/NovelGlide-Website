'use client';

import {useTranslations, useLocale} from 'next-intl';
import StoreButtons from "@/presentation/app_components/store_buttons";
import PhoneFrame from "@/presentation/app_components/phone_frame";
import {HomeScreen, homeScreens} from "@/presentation/app_components/home_screens";

const SIDE_PHONE_SIZES = "(min-width: 768px) 240px, 30vw";

// The hero: a large headline with lots of room around it, the store buttons,
// then three phones side by side rising out of one block of the accent colour.
export default function HeaderSection() {
  const t = useTranslations('AppHeader');
  const locale = useLocale();

  return (
    <header className="flex flex-col items-center pt-8 text-center md:pt-16">
      <h2 className="max-w-4xl text-4xl leading-tight font-bold tracking-tight text-balance [word-break:auto-phrase] text-on-surface sm:text-5xl md:text-7xl">
        {t('title')}
      </h2>
      <p className="mt-5 max-w-xl text-lg text-on-surface-variant md:mt-6 md:text-2xl">
        {t('subtitle')}
      </p>
      <div className="mt-8 md:mt-10">
        <StoreButtons campaign="home-hero"/>
      </div>
      <div className="relative mt-12 h-[17rem] w-full overflow-hidden rounded-[2rem] sm:h-[26rem] sm:rounded-[2.5rem] md:mt-20 md:h-[34rem]">
        <div className="absolute inset-x-0 top-16 bottom-0 rounded-[2rem] bg-primary-container sm:top-28 sm:rounded-[2.5rem] md:top-40"/>
        <div className="relative flex items-start justify-center gap-2 px-2 sm:gap-6 md:gap-10">
          <PhoneFrame
            src={homeScreens.pathOf(locale, HomeScreen.BookDetails)}
            alt="NovelGlide"
            className="mt-10 w-[30%] max-w-[240px] sm:mt-20"
            sizes={SIDE_PHONE_SIZES}
          />
          <PhoneFrame
            src={homeScreens.pathOf(locale, HomeScreen.Bookshelf)}
            alt="NovelGlide"
            className="w-[37%] max-w-[290px]"
            sizes="(min-width: 768px) 290px, 37vw"
            priority
          />
          <PhoneFrame
            src={homeScreens.readerPathOf(locale)}
            alt="NovelGlide"
            className="mt-10 w-[30%] max-w-[240px] sm:mt-20"
            sizes={SIDE_PHONE_SIZES}
          />
        </div>
      </div>
    </header>
  );
}
