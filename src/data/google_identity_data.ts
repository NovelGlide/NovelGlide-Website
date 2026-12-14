// The subset of Google Identity Services this page calls.
type GoogleAccounts = {
  id: {
    initialize: (options: {
      client_id: string;
      callback: (response: {credential?: string}) => void;
      auto_select: boolean;
      cancel_on_tap_outside: boolean;
    }) => void;
    renderButton: (container: HTMLElement, options: {
      type: "standard";
      theme: "outline";
      size: "large";
      text: "signin_with";
      shape: "pill";
      logo_alignment: "center";
      locale: string;
      width: number;
    }) => void;
  };
};

declare global {
  interface Window {
    google?: {accounts: GoogleAccounts};
  }
}

export const GOOGLE_IDENTITY_SCRIPT_URL = "https://accounts.google.com/gsi/client";

// GIS button locales for each site locale.
const GOOGLE_BUTTON_LOCALES: Record<string, string> = {
  "en": "en",
  "ja": "ja",
  "zh-tw": "zh-TW",
  "zh-cn": "zh-CN",
};

export class GoogleIdentityData {
  // Draws Google's own sign-in button; a click hands its ID token to
  // [onIdToken]. Calling it again re-binds the callback.
  renderGoogleSignInButton(
    container: HTMLElement,
    options: {clientId: string; locale: string; width: number; onIdToken: (idToken: string) => void; onFailure: () => void},
  ): void {
    const accounts = window.google?.accounts;
    if (accounts === undefined) {
      options.onFailure();
      return;
    }
    accounts.id.initialize({
      client_id: options.clientId,
      callback: (response) => {
        if (typeof response.credential === "string" && response.credential !== "") {
          options.onIdToken(response.credential);
        } else {
          options.onFailure();
        }
      },
      auto_select: false,
      cancel_on_tap_outside: true,
    });
    accounts.id.renderButton(container, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "signin_with",
      shape: "pill",
      // Logo and words centred together, as on the Apple button beside it.
      logo_alignment: "center",
      locale: GOOGLE_BUTTON_LOCALES[options.locale] ?? "en",
      // Google draws the button between 200 and 400 px wide.
      width: Math.min(400, Math.max(200, Math.round(options.width))),
    });
  }
}
