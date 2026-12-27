import {readFile} from "node:fs/promises";
import {join} from "node:path";
import {ImageResponse} from "next/og";
import {SITE_URL} from "@/config/site";
import {blogRepository} from "@/domain/blog_repository";
import {OgCardError} from "@/domain/og_card_error";

export const alt = "NovelGlide Blog";
export const size = {width: 1200, height: 630};
export const contentType = "image/png";

// Drawn once by the build. Whatever a card needs and can't be read fails the
// build, so a card without its title never ships.
export const dynamic = "force-static";

const LABEL = "NovelGlide Blog";
const BACKGROUND = "linear-gradient(135deg, #1c1917 0%, #44403c 100%)";
const ICON_URL = `${SITE_URL}/images/app_icon.png`;

const FONT_FAMILY_BY_LOCALE: Record<string, string> = {
  en: "Noto Sans",
  ja: "Noto Sans JP",
  "zh-tw": "Noto Sans TC",
  "zh-cn": "Noto Sans SC",
};

type CardParams = {locale: string; slug: string};
type Props = {params: Promise<CardParams>};

class OgCards {
  // One card per post file.
  async listCardParamsAsync(): Promise<CardParams[]> {
    const posts = await blogRepository.getPublishedPosts();
    return posts.map(({locale, slug}) => ({locale, slug}));
  }

  // Fetch a Google Fonts subset covering exactly `text`, in a Satori-compatible
  // format (ttf/otf — Satori cannot read woff2).
  async loadFontAsync(locale: string, text: string): Promise<ArrayBuffer> {
    const family = FONT_FAMILY_BY_LOCALE[locale] ?? "Noto Sans";
    const url =
      `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}` +
      `:wght@700&text=${encodeURIComponent(text)}`;
    const css = await (await this.fetchFileAsync(url)).text();
    const match = /src:\s*url\(([^)]+)\)\s*format\('(?:opentype|truetype)'\)/.exec(css);
    if (match === null) {
      throw new OgCardError(`Google Fonts returned no usable font for ${family}`);
    }
    return (await this.fetchFileAsync(match[1])).arrayBuffer();
  }

  // An image as a data URL. The site's own files are read from public/, since
  // the build may be the first one to hold them.
  async loadImageAsync(url: string): Promise<string> {
    if (url.startsWith(`${SITE_URL}/`)) {
      const file = await readFile(join(process.cwd(), "public", url.slice(SITE_URL.length)));
      return this.buildDataUrl(file, url.endsWith(".png") ? "image/png" : "image/jpeg");
    }
    const response = await this.fetchFileAsync(url);
    return this.buildDataUrl(
      Buffer.from(await response.arrayBuffer()),
      response.headers.get("content-type") ?? "image/jpeg",
    );
  }

  private async fetchFileAsync(url: string): Promise<Response> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new OgCardError(`HTTP ${response.status} for ${url}`);
    }
    return response;
  }

  private buildDataUrl(file: Buffer, mimeType: string): string {
    return `data:${mimeType};base64,${file.toString("base64")}`;
  }

  // Full-bleed card that just shows the post's cover image.
  buildCoverCard(cover: string): ImageResponse {
    return new ImageResponse(
      (
        <div style={{display: "flex", width: "100%", height: "100%", background: BACKGROUND}}>
          <img src={cover} alt="" width={size.width} height={size.height} style={{objectFit: "cover"}}/>
        </div>
      ),
      size,
    );
  }

  buildTitleCard(title: string, icon: string, font: ArrayBuffer): ImageResponse {
    return new ImageResponse(
      (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "100%",
            height: "100%",
            padding: "80px",
            background: BACKGROUND,
            color: "#fafaf9",
            fontFamily: "Brand",
          }}
        >
          <div style={{display: "flex", alignItems: "center", gap: "20px", fontSize: 34, color: "#d6d3d1"}}>
            <img src={icon} alt="" width={64} height={64} style={{borderRadius: 16}}/>
            <span>{LABEL}</span>
          </div>
          <div style={{display: "flex", fontSize: 76, fontWeight: 700, lineHeight: 1.15}}>
            {title}
          </div>
        </div>
      ),
      {
        ...size,
        fonts: [{name: "Brand", data: font, weight: 700, style: "normal"}],
      },
    );
  }
}

const ogCards = new OgCards();

export const generateStaticParams = ogCards.listCardParamsAsync.bind(ogCards);

export default async function OpengraphImage({params}: Props): Promise<ImageResponse> {
  const {locale, slug} = await params;
  const post = await blogRepository.getPost(slug, locale);
  if (post === null) {
    throw new OgCardError(`No post ${slug} in ${locale}`);
  }

  // A real cover beats a generated card — bake it into our own PNG.
  if (post.coverUrl !== null) {
    return ogCards.buildCoverCard(await ogCards.loadImageAsync(post.coverUrl));
  }

  const [icon, font] = await Promise.all([
    ogCards.loadImageAsync(ICON_URL),
    ogCards.loadFontAsync(locale, `${post.title}${LABEL}`),
  ]);
  return ogCards.buildTitleCard(post.title, icon, font);
}
