import {deviceWidths, iconWidths} from "../src/config/image_widths.ts";
import {ImageVariantBuilder} from "./image_variant_builder.ts";

// The last step of `npm run build`: adds the pictures to the exported site.
const count = await new ImageVariantBuilder([...iconWidths, ...deviceWidths]).buildAllAsync("public", "out/_image");
console.log(`Wrote ${count} pictures to out/_image`);
