import {useLocale, useTranslations} from "next-intl";
import {HomeScreen, homeScreens} from "@/presentation/app_components/home_screens";
import PhoneFrame from "@/presentation/app_components/phone_frame";

interface Feature {
  readonly titleKey: string;
  readonly descriptionKey: string;
  readonly image: (locale: string) => string;
}

// One row per feature, each beside a screen of the app that shows it.
const FEATURES: readonly Feature[] = [
  {titleKey: "collectionTitle", descriptionKey: "collectionDescription", image: (locale) => homeScreens.pathOf(locale, HomeScreen.Collection)},
  {titleKey: "bookmarkTitle", descriptionKey: "bookmarkDescription", image: (locale) => homeScreens.pathOf(locale, HomeScreen.Bookmarks)},
  {titleKey: "customFeatTitle", descriptionKey: "customFeatDescription", image: (locale) => homeScreens.readerPathOf(locale)},
  {titleKey: "cloudFeatTitle", descriptionKey: "cloudFeatDescription", image: (locale) => homeScreens.pathOf(locale, HomeScreen.CloudSync)},
  {titleKey: "exploreFeatTitle", descriptionKey: "exploreFeatDescription", image: (locale) => homeScreens.pathOf(locale, HomeScreen.Explore)},
];

function FeatureRow({
  index,
  title,
  description,
  image,
}: Readonly<{index: number, title: string, description: string, image: string}>) {
  const direction = index % 2 === 0 ? "md:flex-row" : "md:flex-row-reverse";
  return (
    <div className={`flex flex-col items-center gap-10 md:gap-16 ${direction}`}>
      <div className="flex-1 text-center md:text-start">
        <p className="text-sm font-medium tracking-widest text-primary">
          {String(index + 1).padStart(2, "0")}
        </p>
        <h4 className="mt-3 text-2xl font-bold text-on-surface md:text-4xl">
          {title}
        </h4>
        <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-on-surface-variant md:mx-0 md:text-lg">
          {description}
        </p>
      </div>
      <div className="flex w-full flex-1 justify-center rounded-[2.5rem] bg-surface-container-low px-6 pt-10 pb-0 md:pt-14">
        <div className="h-[22rem] w-[220px] overflow-hidden sm:h-[26rem] sm:w-[260px]">
          <PhoneFrame
            src={image}
            alt={title}
            className="w-full"
            sizes="(min-width: 640px) 260px, 220px"
          />
        </div>
      </div>
    </div>
  );
}

export default function FeatureSection() {
  const t = useTranslations('FeatureSection');
  const locale = useLocale();
  return (
    <section id="features" className="mt-24 md:mt-40">
      <h3 className="text-center text-3xl font-bold text-on-surface md:text-5xl">
        {t('title')}
      </h3>
      <div className="mt-16 flex flex-col gap-24 md:mt-24 md:gap-32">
        {FEATURES.map((feature, index) => (
          <FeatureRow
            key={feature.titleKey}
            index={index}
            title={t(feature.titleKey)}
            description={t(feature.descriptionKey)}
            image={feature.image(locale)}
          />
        ))}
      </div>
    </section>
  );
}
