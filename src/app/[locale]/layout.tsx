import type { Metadata } from "next";
import { Geist_Mono, Varela_Round, Zen_Maru_Gothic } from "next/font/google";
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import PageAnalytics from "@/presentation/app_components/page_analytics";
import {JsonLd, LinkedData} from "@/presentation/app_components/json_ld";
import "../globals.css";
import React from "react";
import { routing } from "@/i18n/routing";
import {AlternatesBuilder} from "@/i18n/alternates";
import { SITE_URL } from "@/config/site";

const linkedData = new LinkedData();

const alternatesBuilder = new AlternatesBuilder();

// The app's rounded UI fonts (globals.css). Varela Round and Zen Maru Gothic
// are served from this site; Google Fonts' Chiron GoRound TC is not in
// next/font yet, so a stylesheet link loads it for the Chinese pages only.
const varelaRound = Varela_Round({
  variable: "--font-varela-round",
  subsets: ["latin"],
  weight: "400",
});

const zenMaruGothic = Zen_Maru_Gothic({
  variable: "--font-zen-maru",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  // Only the Japanese pages use it first; its Japanese glyphs load by unicode-range.
  preload: false,
});

const CHIRON_STYLESHEET_URL =
  "https://fonts.googleapis.com/css2?family=Chiron+GoRound+TC:wght@400;500;700&display=swap";

// Each language's font first, then the others, as the app orders them.
const FONT_CHAIN: Record<string, string> = {
  ja: "var(--font-zen-maru), 'Chiron GoRound TC', var(--font-varela-round)",
  "zh-tw": "'Chiron GoRound TC', var(--font-zen-maru), var(--font-varela-round)",
  "zh-cn": "'Chiron GoRound TC', var(--font-zen-maru), var(--font-varela-round)",
  en: "var(--font-varela-round), 'Chiron GoRound TC', var(--font-zen-maru)",
};

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Resolves relative alternates (canonical / hreflang) to absolute URLs.
  metadataBase: new URL(SITE_URL),
  title: {
    template: '%s | NovelGlide', // %s will be replaced by the page-specific title
    default: 'NovelGlide', // Fallback title for pages without a specific title
  },
  description: "Your personal e-book reader and library manager.",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

type Props = Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>;

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // Enable static rendering for this locale.
  setRequestLocale(locale);

  return (
    <html
      lang={alternatesBuilder.toBcp47(locale)}
      className={`${varelaRound.variable} ${zenMaruGothic.variable} ${geistMono.variable} scroll-smooth bg-surface p-4 text-on-surface sm:p-8`}
      style={{"--font-ui-chain": FONT_CHAIN[locale] ?? FONT_CHAIN.en} as React.CSSProperties}
    >
      {locale.startsWith("zh") && (
        <head>
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin=""/>
          <link rel="stylesheet" href={CHIRON_STYLESHEET_URL}/>
        </head>
      )}
      <body className="font-sans antialiased">
        <NextIntlClientProvider>
          {children}
        </NextIntlClientProvider>
        <JsonLd data={linkedData.organizationLd()} />
        <JsonLd data={linkedData.websiteLd()} />
        <PageAnalytics />
      </body>
    </html>
  );
}
