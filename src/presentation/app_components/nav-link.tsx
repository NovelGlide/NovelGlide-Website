'use client';

import {Link, usePathname} from '@/i18n/navigation';
import React from "react";

function NavLink({
                   href,
                   children,
                   activeClassName = 'text-on-surface-variant/60',
                   className,
                   exact = false,
                   ...props
                 }: Readonly<{
  href: string,
  children?: React.ReactNode;
  activeClassName?: string;
  className?: string,
  exact?: boolean;
}>) {
  // next-intl's usePathname returns the path WITHOUT the locale prefix, so the
  // existing "/" and "/locale" comparisons keep working across all locales.
  const pathname = usePathname();

  const isActive = exact ? pathname === href : pathname.startsWith(href);
  const classNameList = [className];

  if (isActive) {
    classNameList.push(activeClassName);

    return (
      <span className={classNameList.join(' ')} aria-current="page" {...props}>
        {children}
      </span>
    );
  } else {
    return (
      <Link href={href} className={classNameList.join(' ')} {...props}>
        {children}
      </Link>
    );
  }
}

export default NavLink;