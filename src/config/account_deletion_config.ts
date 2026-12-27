// Client-side settings for the account pages. Every value is public
// (inlined into the browser bundle) but kept in GitHub environment secrets
// rather than the repo, so this public repository names no Firebase project.

import {ApiEnvironment} from "../domain/api_environment.ts";

export type AccountDeletionConfig = {
  firebase: {apiKey: string; projectId: string; appId: string};
  recaptchaEnterpriseSiteKey: string;
  // The OAuth Web client in the same Google Cloud project as the app; the
  // backend accepts its ID tokens, and Drive app data is only visible to it
  // when the projects match.
  googleWebClientId: string;
  appleServicesId: string;
  // Which backend the page calls: production, or the `staging-<name>`
  // functions.
  environment: ApiEnvironment;
  // A debug token registered in Firebase App Check, the only attestation the
  // staging functions accept. Never used in production.
  appCheckDebugToken: string | null;
};

// The `appPlatform` / `appVersion` envelope every backend callable checks.
// Placeholder until the backend adds a web platform and its minimum.
export const WEB_APP_PLATFORM = "web";
export const WEB_APP_VERSION = "1.0.0+1";

type Env = Record<string, string | undefined>;

export class AccountDeletionConfigReader {
  // null when any value is missing: the page then shows its "not set up" notice
  // instead of half-working.
  parseAccountDeletionConfig(env: Env): AccountDeletionConfig | null {
    function read(name: string) {
      return env[name]?.trim() ?? "";
    }
    const values = {
      apiKey: read("NEXT_PUBLIC_FIREBASE_API_KEY"),
      projectId: read("NEXT_PUBLIC_FIREBASE_PROJECT_ID"),
      appId: read("NEXT_PUBLIC_FIREBASE_APP_ID"),
      recaptchaEnterpriseSiteKey: read("NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY"),
      googleWebClientId: read("NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID"),
      appleServicesId: read("NEXT_PUBLIC_APPLE_SERVICES_ID"),
    };
    if (Object.values(values).some((value) => value === "")) {
      return null;
    }
    // Anything but an exact "production" is staging: a build that can't tell
    // never reaches production data.
    const environment: ApiEnvironment = read("NEXT_PUBLIC_API_ENVIRONMENT") === "production" ? ApiEnvironment.Production : ApiEnvironment.Staging;
    const debugToken = read("NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN");
    return {
      firebase: {apiKey: values.apiKey, projectId: values.projectId, appId: values.appId},
      recaptchaEnterpriseSiteKey: values.recaptchaEnterpriseSiteKey,
      googleWebClientId: values.googleWebClientId,
      appleServicesId: values.appleServicesId,
      environment,
      appCheckDebugToken: environment === ApiEnvironment.Staging && debugToken !== "" ? debugToken : null,
    };
  }

  // Next.js inlines NEXT_PUBLIC_* only where each name is written out in full.
  readAccountDeletionConfig(): AccountDeletionConfig | null {
    return this.parseAccountDeletionConfig({
      NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY: process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY,
      NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID,
      NEXT_PUBLIC_APPLE_SERVICES_ID: process.env.NEXT_PUBLIC_APPLE_SERVICES_ID,
      NEXT_PUBLIC_API_ENVIRONMENT: process.env.NEXT_PUBLIC_API_ENVIRONMENT,
      NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN: process.env.NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN,
    });
  }
}

