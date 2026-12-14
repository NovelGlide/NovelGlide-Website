import Image from "next/image";
import NavLink from "@/presentation/app_components/nav-link";
import {CircleUserRound, Download, Languages, Newspaper} from "lucide-react";
import {useTranslations} from 'next-intl';
import {AccountPath} from "@/domain/account_paths";
import {FILLED_BUTTON_CLASS} from "@/presentation/app_components/app_styles";

// The app's IconButton: a 40 px circle, tinted on hover; the current page's
// icon sits on the secondary container, as a selected icon does in the app.
const ICON_BUTTON_CLASS =
  "flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-on-surface/10";
const ICON_BUTTON_ACTIVE_CLASS = "bg-secondary-container text-on-secondary-container!";

export default function AppNav() {
  const tBlog = useTranslations('Blog');
  const tAccount = useTranslations('Account');
  const tLocale = useTranslations('Locales');
  const tDownload = useTranslations('Download');

  return (
    <nav className="flex justify-between items-center mb-8">
      <div className="flex items-center gap-3 sm:gap-4">
        <Image
          className="h-9 w-9 rounded-[10px] sm:h-12 sm:w-12 sm:rounded-xl"
          src="/images/app_icon.png"
          alt="NovelGlide Logo"
          width={48}
          height={48}
          sizes="32px 48px"
        />
        <h1 className="text-xl font-black text-on-surface">
          <NavLink href="/" activeClassName="" exact>
            NovelGlide
          </NavLink>
        </h1>
      </div>
      <ul className="flex items-center gap-1 sm:gap-2">
        <li>
          <NavLink href="/blog" aria-label={tBlog('title')} className={ICON_BUTTON_CLASS} activeClassName={ICON_BUTTON_ACTIVE_CLASS}>
            <Newspaper size={22}/>
          </NavLink>
        </li>
        <li>
          <NavLink href="/locale" exact aria-label={tLocale('title')} className={ICON_BUTTON_CLASS} activeClassName={ICON_BUTTON_ACTIVE_CLASS}>
            <Languages size={22}/>
          </NavLink>
        </li>
        <li>
          <NavLink href={AccountPath.Home} aria-label={tAccount('title')} className={ICON_BUTTON_CLASS} activeClassName={ICON_BUTTON_ACTIVE_CLASS}>
            <CircleUserRound size={22}/>
          </NavLink>
        </li>
        <li>
          <NavLink
            href="/download"
            exact
            aria-label={tDownload('nav')}
            className={`${FILLED_BUTTON_CLASS} ml-1 px-3 sm:px-5`}
            activeClassName="opacity-40 pointer-events-none"
          >
            <Download size={18}/>
            <span className="hidden sm:inline">{tDownload('nav')}</span>
          </NavLink>
        </li>
      </ul>
    </nav>
  );
}
