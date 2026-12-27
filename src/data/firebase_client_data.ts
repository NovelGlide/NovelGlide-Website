import type {FirebaseApp} from "firebase/app";
import type {Auth} from "firebase/auth";
import {
  type AccountDeletionConfig,
  WEB_APP_PLATFORM,
  WEB_APP_VERSION,
} from "@/config/account_deletion_config";
import {remoteConfigDataSource} from "@/data/remote_config_data_source";
import {AccountSessionFailureCode, AccountSessionRules} from "@/domain/account_session";
import {AccountSessionError} from "@/domain/account_session_error";
import {API_REGION_PARAM, ApiRegionRules} from "@/domain/api_region";
import {ApiEnvironment} from "@/domain/api_environment";

const accountSessionRules = new AccountSessionRules();

const apiRegionRules = new ApiRegionRules();

declare global {
  interface Window {
    // Read by Firebase App Check before it starts: a token registered in the
    // console makes it attest with the debug provider, the only one staging
    // accepts; `true` makes it print a new token to register.
    FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string;
  }
}

// Long enough for a cold start (several seconds) on top of the call itself.
const CALLABLE_TIMEOUT_MS = 30_000;
// The whole call, App Check token included.
const CALL_DEADLINE_MS = 40_000;

export type FirebaseClient = {
  auth: Auth;
  authModule: typeof import("firebase/auth");
  // Calls a backend callable with the version envelope and returns its data.
  // Failures throw AccountSessionError.
  call: (name: string, payload: Record<string, unknown>, options?: CallOptions) => Promise<unknown>;
};

export type CallOptions = {
  // Attest with a fresh, single-use App Check token: a callable that spends
  // the token it accepts (submitFeedback) refuses one it has seen before.
  limitedUseAppCheckToken?: boolean;
};

export class FirebaseClientData {
  private app: Promise<FirebaseApp> | null = null;
  private client: Promise<FirebaseClient> | null = null;

  // The Firebase app alone, shared by the callable client and the Remote Config
  // switch (deletion_switch_data.ts), so the switch can be read without App
  // Check or Auth.
  loadFirebaseApp(config: AccountDeletionConfig): Promise<FirebaseApp> {
    this.app ??= import("firebase/app")
      .then((appModule) => appModule.initializeApp(config.firebase))
      .catch((error: unknown) => {
        this.app = null;
        throw error;
      });
    return this.app;
  }

  // The SDK is imported on first use, so only the account pages and the
  // contact page download it.
  // A sign-in is kept in the tab's session storage, so it lasts from the login
  // page to the deletion page; closing the tab or signing out removes it.
  loadFirebaseClient(config: AccountDeletionConfig): Promise<FirebaseClient> {
    this.client ??= this.createClientAsync(config).catch((error: unknown) => {
      // A failed download (offline) must not stick for the life of the page.
      this.client = null;
      throw error;
    });
    return this.client;
  }

  private async createClientAsync(config: AccountDeletionConfig): Promise<FirebaseClient> {
    const [firebaseApp, authModule, appCheckModule, functionsModule] = await Promise.all([
      this.loadFirebaseApp(config),
      import("firebase/auth"),
      import("firebase/app-check"),
      import("firebase/functions"),
    ]);

    // Staging accepts App Check's debug provider alone. A preview build carries
    // the registered token (a preview-only secret; Cloudflare Access keeps
    // everyone else off the page); `next dev` without one prints a new token to register. A production
    // build never sets it (account_deletion_config.ts drops the token there).
    if (config.environment === ApiEnvironment.Staging) {
      const token = config.appCheckDebugToken ?? (process.env.NODE_ENV === "development" ? true : undefined);
      if (token !== undefined) {
        window.FIREBASE_APPCHECK_DEBUG_TOKEN = token;
      }
    }
    appCheckModule.initializeAppCheck(firebaseApp, {
      provider: new appCheckModule.ReCaptchaEnterpriseProvider(config.recaptchaEnterpriseSiteKey),
      isTokenAutoRefreshEnabled: false,
    });
    // No popup/redirect resolver: the page never opens Firebase's own sign-in
    // window, so the authDomain iframe is never loaded.
    // Kept in memory only (Kai, 2026-12-11): nothing of the sign-in is stored
    // in the browser, so reloading or leaving the page signs out.
    const auth = authModule.initializeAuth(firebaseApp, {persistence: authModule.inMemoryPersistence});
    // The backend's region comes from Remote Config before the first call, so a
    // move needs no deploy of this site; an unreadable one is the built-in
    // region (domain/api_region.ts).
    const region = apiRegionRules.resolveApiRegion(await remoteConfigDataSource.readStringAsync(firebaseApp, API_REGION_PARAM));
    const functions = functionsModule.getFunctions(firebaseApp, region);

    // Staging deploys every callable beside production's as `staging-<name>`.
    const namePrefix = config.environment === ApiEnvironment.Staging ? "staging-" : "";

    async function callAsync(name: string, payload: Record<string, unknown>, options: CallOptions = {}): Promise<unknown> {
      const callable = functionsModule.httpsCallable(functions, `${namePrefix}${name}`, {
        timeout: CALLABLE_TIMEOUT_MS,
        limitedUseAppCheckTokens: options.limitedUseAppCheckToken ?? false,
      });
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        // The SDK's timeout starts only after the App Check token: a reCAPTCHA
        // script that never loads (blocked, offline) would otherwise wait forever.
        const deadline = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new AccountSessionError(AccountSessionFailureCode.Network)), CALL_DEADLINE_MS);
        });
        const result = await Promise.race([
          callable({...payload, appVersion: WEB_APP_VERSION, appPlatform: WEB_APP_PLATFORM}),
          deadline,
        ]);
        return result.data;
      } catch (error) {
        if (error instanceof functionsModule.FunctionsError) {
          throw new AccountSessionError(
            accountSessionRules.classifyCallableError(error.code, error.details),
            {code: error.code, details: error.details},
          );
        }
        // A limited-use token that can't be fetched is thrown as App Check's own error.
        const appCheckFailure = accountSessionRules.classifyAppCheckError(error, navigator.onLine);
        if (appCheckFailure !== null) {
          throw new AccountSessionError(appCheckFailure);
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }

    return {auth, authModule, call: callAsync};
  }
}

// One shared instance: the app and the client are created once per page.
export const firebaseClientData = new FirebaseClientData();
