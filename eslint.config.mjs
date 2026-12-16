import { FlatCompat } from "@eslint/eslintrc";
import kaiTw from "@kai-tw/eslint-config";

const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
});

// The shared rules govern the app's TypeScript. The config files stay on the
// Next rules alone.
const appFiles = ["src/**/*.{ts,tsx}", "test/**/*.ts", "*.ts"];

const sharedNamingOptions =
  kaiTw.configs.next[0].rules["@typescript-eslint/naming-convention"].slice(1);

const foreignPropertyNames = [
  // Google Identity Services and Sign in with Apple
  "client_id",
  "auto_select",
  "cancel_on_tap_outside",
  "logo_alignment",
  "id_token",
  "AppleID",
  // Store links
  "utm_source",
  "utm_medium",
  "utm_campaign",
  // Environment variables
  "NEXT_PUBLIC_[A-Z_]+",
  "FIREBASE_APPCHECK_DEBUG_TOKEN",
  // React
  "__html",
];

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
    ],
  },
  {
    // Four of the shared rules read types.
    files: appFiles,
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  // Shared rules, pinned by tag in package.json.
  ...kaiTw.configs.next.map((config) =>
    config.files ? config : { ...config, files: appFiles },
  ),
  {
    // Names that an outside API fixes: the Google and Apple
    // payloads, the analytics query keys, the environment
    // variables and the one React prop that holds raw HTML. ESLint takes a
    // rule's options whole, so the shared ones are repeated, then these.
    files: appFiles,
    rules: {
      "@typescript-eslint/naming-convention": [
        "error",
        ...sharedNamingOptions,
        {
          selector: ["objectLiteralProperty", "typeProperty"],
          format: null,
          filter: {
            regex: `^(?:${foreignPropertyNames.join("|")})$`,
            match: true,
          },
        },
        {
          // next-intl names its link component `Link`.
          selector: "variable",
          modifiers: ["destructured"],
          format: null,
          filter: { regex: "^Link$", match: true },
        },
      ],
    },
  },
  {
    // The shared no-empty-catch rule takes a catch whose parameter starts
    // with `_` as one that drops the error on purpose.
    files: appFiles,
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // Firebase App Check and Google Analytics read their switches from
    // `window` (the App Check debug token, GA's `ga-disable-<id>` opt-out), so
    // these two files may write to it. Module-level `let` stays banned.
    files: [
      "src/data/firebase_client_data.ts",
      "src/presentation/app_components/google_analytics.tsx",
    ],
    rules: {
      "@kai-tw/no-global-variable": ["error", { globalObjectWrites: false }],
    },
  },
  {
    // node:test's `test()` returns a promise that the runner collects, so a
    // call that is not awaited is how a test file is written. A test file's
    // small helpers (a request builder, a stub) sit beside the tests that use
    // them, so the shared rule that moves functions into classes is off here.
    files: ["test/**/*.ts"],
    rules: {
      "@kai-tw/no-top-level-function": "off",
      "@typescript-eslint/no-floating-promises": [
        "error",
        {
          allowForKnownSafeCalls: [
            {
              from: "package",
              package: "node:test",
              name: ["test", "describe", "it"],
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;
