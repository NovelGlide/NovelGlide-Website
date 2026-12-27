import {mkdir, readdir} from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// Writes each PNG of a folder as WebP in every width, under
// <output>/<width>/<name>.webp, the addresses ImageUrlBuilder builds. A width
// wider than the picture keeps the picture's own size.
export class ImageVariantBuilder {
  private readonly _widths: readonly number[];

  constructor(widths: readonly number[]) {
    this._widths = widths;
  }

  // Returns how many files it wrote.
  async buildAllAsync(sourceDirectory: string, outputDirectory: string): Promise<number> {
    const names = await readdir(sourceDirectory, {recursive: true});
    const counts = await Promise.all(names
      .filter((name) => name.endsWith(".png"))
      .map((name) => this.buildVariantsAsync(sourceDirectory, name, outputDirectory)));
    return counts.reduce((total, count) => total + count, 0);
  }

  private async buildVariantsAsync(sourceDirectory: string, name: string, outputDirectory: string): Promise<number> {
    await Promise.all(this._widths.map(async (width) => {
      const target = path.join(outputDirectory, String(width), name.replace(/\.png$/, ".webp"));
      await mkdir(path.dirname(target), {recursive: true});
      await sharp(path.join(sourceDirectory, name))
        .resize({width, withoutEnlargement: true})
        .webp({quality: 75})
        .toFile(target);
    }));
    return this._widths.length;
  }
}
