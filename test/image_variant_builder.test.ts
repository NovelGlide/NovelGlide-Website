import assert from "node:assert/strict";
import {existsSync, readdirSync} from "node:fs";
import {mkdir, mkdtemp, rm, writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {after, before, describe, it} from "node:test";
import sharp from "sharp";
import buildImageUrl from "../src/config/image_url_builder.ts";
import {deviceWidths, iconWidths} from "../src/config/image_widths.ts";
import {ImageVariantBuilder} from "../tool/image_variant_builder.ts";

describe("ImageVariantBuilder", () => {
  let folder: string;
  before(async () => {
    folder = await mkdtemp(join(tmpdir(), "image-variants-"));
    await mkdir(join(folder, "source", "home", "en"), {recursive: true});
    await sharp({create: {width: 100, height: 200, channels: 3, background: "#123456"}})
      .png()
      .toFile(join(folder, "source", "home", "en", "reader.png"));
    await writeFile(join(folder, "source", "note.txt"), "not a picture");
  });
  after(() => rm(folder, {recursive: true}));

  it("writes every PNG in every width, never larger than the original", async () => {
    const output = join(folder, "output");
    const count = await new ImageVariantBuilder([48, 640]).buildAllAsync(join(folder, "source"), output);
    assert.equal(count, 2);
    const small = await sharp(join(output, "48", "home", "en", "reader.webp")).metadata();
    const large = await sharp(join(output, "640", "home", "en", "reader.webp")).metadata();
    assert.deepEqual([small.format, small.width, small.height], ["webp", 48, 96]);
    assert.deepEqual([large.format, large.width, large.height], ["webp", 100, 200]);
  });

  it("writes the file each picture's address names", async () => {
    const output = join(folder, "site");
    const widths = [...iconWidths, ...deviceWidths];
    await new ImageVariantBuilder(widths).buildAllAsync(join(folder, "source"), join(output, "_image"));
    for (const width of widths) {
      const address = buildImageUrl({src: "/home/en/reader.png", width});
      assert.ok(existsSync(join(output, address)), address);
    }
  });
});

describe("ImageUrlBuilder", () => {
  it("leaves a picture the build doesn't convert as it is", () => {
    assert.equal(buildImageUrl({src: "https://other.example/a.png", width: 640}), "https://other.example/a.png");
    assert.equal(buildImageUrl({src: "/images/photo.jpg", width: 640}), "/images/photo.jpg");
  });

  it("covers every picture in public/", () => {
    const names = ["blog", "images"].flatMap((folder) =>
      readdirSync(join(import.meta.dirname, "..", "public", folder), {recursive: true, encoding: "utf8"}));
    assert.deepEqual(names.filter((name) => name.includes(".") && !name.endsWith(".png")), []);
  });
});
