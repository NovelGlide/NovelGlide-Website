import {bindings, defineConfig} from "cf/config";

// Kept in worker/ because cf refuses to run in a folder whose package.json
// lists Next.js ("migrate to vinext").
export default defineConfig({
  worker: {
    name: "novelglide-website",
    compatibilityDate: "2026-12-01",
    entrypoint: "index.ts",
    workersDev: false,
    previewUrls: true,
    // A Custom Domain: Cloudflare keeps its DNS record and certificate. A deploy
    // from GitHub doesn't apply this; `npx cf workers triggers deploy` does.
    domains: ["novelglide.kai-wu.net"],
    assets: {
      htmlHandling: "drop-trailing-slash",
      notFoundHandling: "404-page",
      // Pages go through the Worker; what never depends on the language is
      // served without it and doesn't count against the daily requests.
      runWorkerFirst: [
        "/*",
        "!/_next/*",
        "!/_image/*",
        "!/images/*",
        "!/robots.txt",
        "!/sitemap.xml",
        "!/favicon.ico",
      ],
    },
    env: {
      assets: bindings.assets(),
    },
  },
});
