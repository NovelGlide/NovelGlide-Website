'use client';

import {LogOut, User} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {createElement, type ReactNode, useEffect, useRef, useState} from "react";
import {type AccountDeletionConfig, AccountDeletionConfigReader} from "@/config/account_deletion_config";
import {GoogleIdentityData} from "@/data/google_identity_data";
import {type AccountSession, AccountSessionFailureCode, SignInProvider} from "@/domain/account_session";
import {accountSessionRepository} from "@/domain/account_session_repository";
import {deletionSwitchRepository} from "@/domain/deletion_switch_repository";
import {AlternatesBuilder} from "@/i18n/alternates";
import {EmailMasker} from "@/presentation/account_deletion/masked_email";

// What the account page's parts share: the config, the sign-in buttons, the
// signed-in line, the buttons' look and the switch.

const accountDeletionConfigReader = new AccountDeletionConfigReader();

const emailMasker = new EmailMasker();

const googleIdentityData = new GoogleIdentityData();

const alternatesBuilder = new AlternatesBuilder();

// Inlined at build time; null in a checkout without the Vercel env.
export const CONFIG = accountDeletionConfigReader.readAccountDeletionConfig();

// A cancelled sign-in is not a failure to report, so it never reaches a step.
export type ReportedFailure = Exclude<AccountSessionFailureCode, "cancelled">;

export const FAILURE_MESSAGE_KEY: Record<ReportedFailure, string> = {
  [AccountSessionFailureCode.SignInFailed]: "errorSignIn",
  [AccountSessionFailureCode.Network]: "errorNetwork",
  [AccountSessionFailureCode.Unavailable]: "errorUnavailable",
  [AccountSessionFailureCode.UpdateRequired]: "errorUpdateRequired",
  [AccountSessionFailureCode.WrongAccount]: "errorWrongAccount",
};

export const PROVIDER_NAME: Record<SignInProvider, string> = {
  [SignInProvider.Google]: "Google",
  [SignInProvider.Apple]: "Apple",
};

export class AccountPageSupport {
  subscribeOnline(onChange: () => void): () => void {
    window.addEventListener("online", onChange);
    window.addEventListener("offline", onChange);
    return () => {
      window.removeEventListener("online", onChange);
      window.removeEventListener("offline", onChange);
    };
  }

  // Apple's "Hide My Email" relays mail through this domain. The profile card
  // shows "No email" then, since the address means nothing to the reader.
  isAppleRelayEmail(email: string): boolean {
    return email.toLowerCase().endsWith("@privaterelay.appleid.com");
  }

  // Reads the Remote Config switch (deletion_switch.ts) and follows its
  // changes, so a console change shows or hides the page without a reload.
  // Returns the function that stops following it.
  watchSwitch(config: AccountDeletionConfig, onOpen: (open: boolean) => void): () => void {
    let active = true;
    void deletionSwitchRepository.isOpenAsync(config).then((isOpen) => {
      if (active) {
        onOpen(isOpen);
      }
    });
    const removeListener = deletionSwitchRepository.addListener(config, (isOpen) => {
      if (active) {
        onOpen(isOpen);
      }
    });
    return () => {
      active = false;
      removeListener();
    };
  }

  // An account page's path in [locale].
  localizedPath(locale: string, path: string): string {
    return alternatesBuilder.localizedPath(locale, path);
  }
}

export const accountPageSupport = new AccountPageSupport();

// The signed-in account, as the app's profile card shows it: an avatar and
// the address, masked. Apple's relay address, or none, reads "No email".
export function ProfileCard({session: {email}}: {session: AccountSession}) {
  const t = useTranslations("Account");
  const shown = email === null || accountPageSupport.isAppleRelayEmail(email) ? t("noEmail") : emailMasker.maskEmail(email);
  return (
    <div className="flex items-center gap-4 rounded-3xl bg-surface-container px-6 py-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
        <User aria-hidden="true" size={24}/>
      </span>
      <p className="min-w-0 truncate text-base text-on-surface">{shown}</p>
    </div>
  );
}

// A row of the app's actions card (a ListTile): an icon, a title, an optional
// subtitle and an optional trailing part. A row with no onClick is not a
// button; a disabled one is drawn at the app's disabled opacity.
export function ActionRow({icon, title, subtitle, trailing, isDanger = false, disabled = false, onClick}: {
  icon: typeof LogOut;
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  isDanger?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}) {
  const colour = isDanger ? "text-error" : "text-on-surface";
  // A disabled row dims its icon and title only: the subtitle says why it is
  // disabled (an error, not yet available), so it stays fully readable.
  const dimmed = disabled ? "opacity-40" : "";
  const body = (
    <>
      {createElement(icon, {"aria-hidden": true, size: 24, className: `shrink-0 ${isDanger ? "text-error" : "text-on-surface-variant"} ${dimmed}`})}
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <span className={`text-base ${colour} ${dimmed}`}>{title}</span>
        {subtitle !== undefined && <span className="text-sm text-on-surface-variant">{subtitle}</span>}
      </span>
    </>
  );
  const rowClass = "flex min-h-14 w-full items-center gap-4 rounded-2xl px-4 py-2";
  return (
    <div className="flex items-center gap-1">
      {onClick === undefined
        ? <div className={rowClass}>{body}</div>
        : (
          <button type="button" onClick={onClick} disabled={disabled} className={`${rowClass} enabled:hover:bg-on-surface/5`}>
            {body}
          </button>
        )}
      {trailing}
    </div>
  );
}

// The sign-out row: a spinner at its end while signing out.
export function SignOutRow({signingOut, disabled, onSignOut}: {
  signingOut: boolean;
  disabled: boolean;
  onSignOut: () => void;
}) {
  const tAccount = useTranslations("Account");
  return (
    <ActionRow
      icon={LogOut}
      title={tAccount("signOut")}
      disabled={disabled || signingOut}
      onClick={onSignOut}
      trailing={signingOut ? <span className="px-4 text-on-surface-variant"><Spinner/></span> : undefined}
    />
  );
}

// Google's and Apple's buttons, for the first sign-in and for signing in again.
export function SignInButtons({providers, isLocked, googleReady, appleScriptReady, onGoogleIdToken, onApple, onGoogleFailure}: {
  providers: SignInProvider[];
  // Offline, or a sign-in already under way: both buttons are drawn but take no tap.
  isLocked: boolean;
  googleReady: boolean;
  appleScriptReady: boolean;
  onGoogleIdToken: (idToken: string) => void;
  onApple: () => void;
  onGoogleFailure: () => void;
}) {
  const t = useTranslations("AccountDeletion");
  const locale = useLocale();
  const googleButton = useRef<HTMLDivElement>(null);
  // Apple's button works only once the next sign-in is prepared (see
  // prepareAppleSignIn); each attempt uses the preparation up.
  const [appleArmed, setAppleArmed] = useState(false);
  const showGoogle = providers.includes(SignInProvider.Google);
  const showApple = providers.includes(SignInProvider.Apple);

  // The latest handlers, so Google's button needs drawing only once.
  const handlers = useRef({onGoogleIdToken, onGoogleFailure});
  useEffect(() => {
    handlers.current = {onGoogleIdToken, onGoogleFailure};
  });

  useEffect(() => {
    if (CONFIG === null || !showGoogle || !googleReady || googleButton.current === null) {
      return;
    }
    googleIdentityData.renderGoogleSignInButton(googleButton.current, {
      clientId: CONFIG.googleWebClientId,
      locale,
      // As wide as the column, so both buttons line up with the notices.
      width: googleButton.current.clientWidth,
      onIdToken: (idToken) => handlers.current.onGoogleIdToken(idToken),
      onFailure: () => handlers.current.onGoogleFailure(),
    });
  }, [showGoogle, googleReady, locale]);

  useEffect(() => {
    if (!showApple || !appleScriptReady) {
      return;
    }
    let current = true;
    void accountSessionRepository.prepareAppleSignIn().then((armed) => {
      if (current) {
        setAppleArmed(armed);
      }
    });
    return () => {
      current = false;
    };
  }, [showApple, appleScriptReady]);

  return (
    <div className={`flex w-full flex-col items-center gap-3 ${isLocked ? "pointer-events-none opacity-40" : ""}`}>
      {showGoogle && <div ref={googleButton} className="flex min-h-10 w-full max-w-[400px] justify-center"/>}
      {showApple && (
        <button
          type="button"
          onClick={() => {
            setAppleArmed(false);
            onApple();
          }}
          disabled={!appleArmed || isLocked}
          className="flex h-10 w-full max-w-[400px] items-center justify-center gap-2 rounded-full bg-black text-sm font-medium text-white"
        >
          <AppleLogo/>
          {t("signInWithApple")}
        </button>
      )}
    </div>
  );
}

export function Spinner() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 animate-spin fill-none stroke-current">
      <circle cx="12" cy="12" r="9" strokeWidth="3" strokeOpacity="0.3"/>
      <path d="M21 12a9 9 0 0 0-9-9" strokeWidth="3" strokeLinecap="round"/>
    </svg>
  );
}

function AppleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 17 20" className="h-[18px] w-[15px] fill-current">
      <path d="M14.2 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9C3.6 4.8 2 5.8 1.1 7.3c-1.9 3.2-.5 8 1.3 10.6.9 1.3 1.9 2.7 3.3 2.6 1.3-.1 1.8-.8 3.4-.8s2 .8 3.4.8c1.4 0 2.3-1.3 3.1-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.8-1.1-2.8-4.3zM11.7 3c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.4-.6 3.1-1.5z"/>
    </svg>
  );
}
