// The app screens the home page shows, rendered per site locale with that
// language's public-domain books (public/images/home/<locale>/).
export enum HomeScreen {
  Bookshelf = "home",
  Explore = "explore",
  BookDetails = "toc",
  CloudSync = "cloud_sync",
  Collection = "collection",
  Bookmarks = "bookmarks",
}

// Japanese and Traditional Chinese readers read vertical text, so their pages
// show the vertical reader; English and Simplified Chinese show the horizontal one.
const VERTICAL_LOCALES = new Set(["ja", "zh-tw"]);

export class HomeScreens {
  pathOf(locale: string, screen: HomeScreen): string {
    return `/images/home/${locale}/${screen}.png`;
  }

  readerPathOf(locale: string): string {
    const name = VERTICAL_LOCALES.has(locale) ? "reader_vertical" : "reader";
    return `/images/home/${locale}/${name}.png`;
  }
}

export const homeScreens = new HomeScreens();
