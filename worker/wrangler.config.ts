import {defineWranglerConfig} from "wrangler/experimental-config";

// What cf hands to wrangler, which does the bundling.
export default defineWranglerConfig({
  // Next's request classes read __dirname as they load, and a Worker has none.
  define: {
    __dirname: '""',
  },
  assetsDirectory: "../out",
});
