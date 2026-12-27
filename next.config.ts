import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';
import {deviceWidths, iconWidths} from "./src/config/image_widths.ts";

const nextConfig: NextConfig = {
  // The build writes plain files to out/, which Cloudflare serves; the Worker
  // in front of them (worker/) handles languages and moved addresses. `next dev`
  // keeps its server, since middleware doesn't run with an export.
  output: process.env.NODE_ENV === "production" ? "export" : undefined,
  images: {
    loader: "custom",
    loaderFile: "./src/config/image_url_builder.ts",
    deviceSizes: deviceWidths,
    imageSizes: iconWidths,
  },
  env: {
    // Which backend the account pages call: only a build with
    // SITE_ENV=production, which deploy.yml sets on `main` alone, reaches
    // production; previews and local builds call staging
    // (src/config/account_deletion_config.ts).
    NEXT_PUBLIC_API_ENVIRONMENT: process.env.SITE_ENV === "production" ? "production" : "staging",
  },
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);
