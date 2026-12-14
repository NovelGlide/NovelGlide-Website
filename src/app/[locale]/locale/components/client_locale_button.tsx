'use client';

import SupportedLocales from "@/i18n/support_locales";
import {Check} from "lucide-react";
import {usePathname, useRouter} from "@/i18n/navigation";

export default function ClientLocaleButton({
                                             locale,
  currentTranslation,
  originalTranslation,
                                           }: Readonly<{
  locale: SupportedLocales,
  currentTranslation: string,
  originalTranslation: string,
}>) {
  const router = useRouter();
  const pathname = usePathname();
  const isActive = currentTranslation === originalTranslation;

  return (
    <button
      className={
        "flex w-full items-center gap-4 rounded-2xl px-4 py-3 text-left transition-colors " +
        "hover:bg-on-surface/5 disabled:bg-secondary-container"
      }
      onClick={() => {
        // Switch locale by navigating to the same path under the target locale.
        // next-intl's usePathname returns the locale-agnostic path, so this keeps
        // the user on the current page while changing the language prefix.
        router.replace(pathname, {locale});
      }}
      disabled={isActive}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base text-on-surface">{currentTranslation}</span>
        <span className="text-sm text-on-surface-variant">{originalTranslation}</span>
      </span>
      {isActive && <Check aria-hidden="true" size={24} className="shrink-0 text-primary"/>}
    </button>
  );
}
