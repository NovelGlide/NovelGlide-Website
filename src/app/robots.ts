import type {MetadataRoute} from "next";
import {SITE_URL} from "@/config/site";

// Written once by the build: the site is exported as static files.
export const dynamic = "force-static";

// Replaces next-sitemap's generated robots.txt.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {userAgent: "*", allow: "/"},
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
