import {AccountPath} from "@/domain/account_paths";
import {AccountSessionFailureCode} from "@/domain/account_session";
import {AccountSessionError} from "@/domain/account_session_error";
import {AppleNonce} from "@/domain/apple_nonce";

const appleNonce = new AppleNonce();

// The subset of Sign in with Apple JS this page calls.
type AppleIdAuth = {
  init: (options: {
    clientId: string;
    redirectURI: string;
    state: string;
    nonce: string;
    usePopup: boolean;
  }) => void;
  signIn: () => Promise<{authorization?: {id_token?: string; state?: string}}>;
};

type AppleSignInResponse = Awaited<ReturnType<AppleIdAuth["signIn"]>>;

declare global {
  interface Window {
    AppleID?: {auth: AppleIdAuth};
  }
}

// Apple JS reports a closed or cancelled window as a rejected `{error}`.
const APPLE_CANCEL_ERRORS = new Set(["popup_closed_by_user", "user_cancelled_authorize"]);

// The script's locale segment for each site locale.
const APPLE_SCRIPT_LOCALES: Record<string, string> = {
  "en": "en_US",
  "ja": "ja_JP",
  "zh-tw": "zh_TW",
  "zh-cn": "zh_CN",
};

export type AppleIdentity = {idToken: string; rawNonce: string};

export class AppleSignInData {
  // The nonce and state of the next sign-in, set up before the click. Browsers
  // (Safari above all) only let a click open a window for a short moment, so
  // nothing slow (hashing, downloading Firebase) may run between the click and
  // Apple's window: everything Apple needs is prepared here first.
  private prepared: {rawNonce: string; state: string} | null = null;

  appleScriptUrl(locale: string): string {
    const appleLocale = APPLE_SCRIPT_LOCALES[locale] ?? "en_US";
    return `https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/${appleLocale}/appleid.auth.js`;
  }

  // Resolves to whether the next requestAppleIdentity can run. No name or email
  // is asked for: the page only needs the identity. Even in popup mode Apple
  // requires a redirect URI registered on the Services ID: the un-prefixed
  // account page, for the first sign-in and for signing in again alike.
  async prepareAppleSignInAsync(servicesId: string): Promise<boolean> {
    const appleAuth = window.AppleID?.auth;
    if (appleAuth === undefined) {
      return false;
    }
    const rawNonce = appleNonce.createRawNonce();
    const state = appleNonce.createRawNonce();
    appleAuth.init({
      clientId: servicesId,
      redirectURI: `${window.location.origin}${AccountPath.Home}`,
      state,
      nonce: await appleNonce.sha256HexAsync(rawNonce),
      usePopup: true,
    });
    this.prepared = {rawNonce, state};
    return true;
  }

  // Opens Apple's window synchronously, so call it first thing in the click
  // handler. Each preparation is used once; prepare again before the next try.
  async requestAppleIdentityAsync(): Promise<AppleIdentity> {
    const appleAuth = window.AppleID?.auth;
    const current = this.prepared;
    this.prepared = null;
    if (appleAuth === undefined || current === null) {
      throw new AccountSessionError(AccountSessionFailureCode.Unavailable);
    }

    let response: AppleSignInResponse;
    try {
      response = await appleAuth.signIn();
    } catch (error) {
      throw this.failureOf(error);
    }
    return this.readIdentity(response, current);
  }

  // Apple JS reports a closed or cancelled window as a rejected `{error}`.
  private failureOf(error: unknown): AccountSessionError {
    const code = (error as {error?: unknown} | null)?.error;
    return new AccountSessionError(
      typeof code === "string" && APPLE_CANCEL_ERRORS.has(code) ? AccountSessionFailureCode.Cancelled : AccountSessionFailureCode.SignInFailed,
    );
  }

  // The identity of a finished sign-in, when it answers the state this
  // preparation set.
  private readIdentity(response: AppleSignInResponse, current: {rawNonce: string; state: string}): AppleIdentity {
    const idToken = response.authorization?.id_token;
    if (typeof idToken !== "string" || idToken === "" || response.authorization?.state !== current.state) {
      throw new AccountSessionError(AccountSessionFailureCode.SignInFailed);
    }
    return {idToken, rawNonce: current.rawNonce};
  }
}

// One shared instance: the preparation made on page load is the one the click uses.
export const appleSignInData = new AppleSignInData();
