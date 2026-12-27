import type {ImageLoaderProps} from "next/image";

// Points `next/image` at the WebP files tool/build_images.ts wrote into the
// built site. `next dev` has no such files, so it serves the original; so does
// a picture the tool doesn't convert.
export class ImageUrlBuilder {
  buildImageUrl({src, width}: ImageLoaderProps): string {
    if (process.env.NODE_ENV === "development") {
      return `${src}?w=${width}`;
    }
    return src.startsWith("/") && src.endsWith(".png")
      ? `/_image/${width}${src.replace(/\.png$/, ".webp")}`
      : src;
  }
}

// Next's `loaderFile` calls the default export as a plain function.
export default new ImageUrlBuilder().buildImageUrl;
