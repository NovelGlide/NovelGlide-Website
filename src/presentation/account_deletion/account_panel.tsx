'use client';

import {CircleAlert, CloudOff, Info} from "lucide-react";
import Script from "next/script";
import {useLocale, useTranslations} from "next-intl";
import {useCallback, useState, useSyncExternalStore} from "react";
import {appleSignInData} from "@/data/apple_sign_in_data";
import {GOOGLE_IDENTITY_SCRIPT_URL} from "@/data/google_identity_data";
import {AccountSessionFailureCode, type AccountSession, type SignInOutcome} from "@/domain/account_session";
import {AccountSessionError} from "@/domain/account_session_error";
import {accountSessionRepository} from "@/domain/account_session_repository";
import {DELETION_STATUS_PATH} from "@/domain/deletion_request_status";
import {
  accountPageSupport,
  CONFIG,
  ProfileCard,
  SignOutRow,
} from "@/presentation/account_deletion/account_components";
import AccountDeletionSection, {AcceptedStep} from "@/presentation/account_deletion/account_deletion_section";
import {type LoginContext, type LoginProblem, LoginSection} from "@/presentation/account_deletion/account_login_section";
import {CARD_CLASS} from "@/presentation/app_components/app_styles";
import {Notice, NoticeTone} from "@/presentation/app_components/notice";

// The account page (/account), one page as in the app: signed out, the
// sign-in prompt; signed in, the account and its actions (sign out, delete);
// once a deletion is accepted, its request code. The sign-in is kept in
// memory only (Kai, 2026-12-11), so the page always opens signed out and a
// reload signs out.
type SignedOutView = {kind: "signedOut"; problem: LoginProblem | null; checking: boolean; hasSignedOut: boolean};

type AccountView =
  | SignedOutView
  | {kind: "signedIn"; session: AccountSession}
  | {kind: "accepted"; requestCode: string | null};

const SIGNED_OUT: SignedOutView = {kind: "signedOut", problem: null, checking: false, hasSignedOut: false};

class AccountViews {
  // The view a sign-in that did not sign in leads to.
  viewFor(outcome: Exclude<SignInOutcome, {kind: "signedIn"}>): AccountView {
    switch (outcome.kind) {
      case "noAccount":
        return {...SIGNED_OUT, problem: {kind: "noAccount", provider: outcome.provider}};
      case "deleting":
        return {...SIGNED_OUT, problem: {kind: "deleting"}};
      case "suspended":
        // The copy for a fixed-term suspension is not settled yet (〈帳號停權〉
        // 「文案」); until it is, the reader is told to try later rather than
        // shown a wrong reason.
        return {
          ...SIGNED_OUT,
          problem: outcome.endsAt === null
            ? {kind: "permanentlySuspended"}
            : {kind: "failure", code: AccountSessionFailureCode.Unavailable},
        };
    }
  }

  // A thrown sign-in. A cancelled one is not reported.
  viewForError(error: unknown): AccountView {
    const code = error instanceof AccountSessionError ? error.code : AccountSessionFailureCode.Unavailable;
    return code === AccountSessionFailureCode.Cancelled
      ? SIGNED_OUT
      : {...SIGNED_OUT, problem: {kind: "failure", code}};
  }
}

const accountViews = new AccountViews();

export default function AccountPanel() {
  const tAccount = useTranslations("Account");
  const locale = useLocale();
  const online = useSyncExternalStore(accountPageSupport.subscribeOnline, () => navigator.onLine, () => true);
  const [view, setView] = useState<AccountView>(SIGNED_OUT);
  const [googleReady, setGoogleReady] = useState(false);
  const [appleScriptReady, setAppleScriptReady] = useState(false);

  const signIn = useCallback(async (attempt: () => Promise<SignInOutcome>) => {
    setView({...SIGNED_OUT, checking: true});
    try {
      const outcome = await attempt();
      setView(outcome.kind === "signedIn" ? {kind: "signedIn", session: outcome.session} : accountViews.viewFor(outcome));
    } catch (error) {
      // Anything unexpected reads as "try later", never as signed in. A
      // session that did sign in is let go: the reader starts over.
      await accountSessionRepository.signOut().catch((signOutError: unknown) => {
        console.warn("Signing out failed", signOutError);
      });
      setView(accountViews.viewForError(error));
    }
  }, []);

  // Not set up (a checkout without the Vercel env): nothing can sign in.
  if (CONFIG === null) {
    return <Notice tone={NoticeTone.Neutral} icon={Info} title={tAccount("notYetAvailable")}/>;
  }

  const context: LoginContext = {
    online,
    googleReady,
    appleScriptReady,
    statusPath: accountPageSupport.localizedPath(locale, DELETION_STATUS_PATH),
    onGoogleIdToken: (idToken) => void signIn(() => accountSessionRepository.signInWithGoogle(idToken)),
    onApple: () => void signIn(() => accountSessionRepository.signInWithApple()),
    onGoogleFailure: () => setView({...SIGNED_OUT, problem: {kind: "failure", code: AccountSessionFailureCode.SignInFailed}}),
  };

  return (
    <>
      {/* Also for signing in again before a late deletion request. */}
      <Script src={GOOGLE_IDENTITY_SCRIPT_URL} strategy="afterInteractive" onReady={() => setGoogleReady(true)}/>
      <Script src={appleSignInData.appleScriptUrl(locale)} strategy="afterInteractive" onReady={() => setAppleScriptReady(true)}/>
      <AccountViewSection view={view} context={context} setView={setView}/>
    </>
  );
}

function AccountViewSection({view, context, setView}: {
  view: AccountView;
  context: LoginContext;
  setView: (view: AccountView) => void;
}) {
  switch (view.kind) {
    case "signedOut":
      return (
        <LoginSection problem={view.problem} checking={view.checking} hasSignedOut={view.hasSignedOut} context={context}/>
      );
    case "signedIn":
      return <SignedInSection session={view.session} context={context} setView={setView}/>;
    case "accepted":
      return <AcceptedStep requestCode={view.requestCode} statusPath={context.statusPath}/>;
  }
}

// The app's signed-in account page: the offline notice, the profile card and
// the actions card (sign out, delete account).
function SignedInSection({session, context, setView}: {
  session: AccountSession;
  context: LoginContext;
  setView: (view: AccountView) => void;
}) {
  const tAccount = useTranslations("Account");
  const tGeneral = useTranslations("General");
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onAccepted = useCallback((requestCode: string | null) => {
    setView({kind: "accepted", requestCode});
  }, [setView]);

  function signOut() {
    setSigningOut(true);
    setSignOutFailed(false);
    accountSessionRepository.signOut().then(() => {
      setView({...SIGNED_OUT, hasSignedOut: true});
    }, () => {
      setSigningOut(false);
      setSignOutFailed(true);
    });
  }

  return (
    <section className="flex flex-col gap-4">
      {!context.online && (
        <Notice tone={NoticeTone.Neutral} icon={CloudOff} title={tGeneral("offline")} caption={tAccount("deleteOfflineCaption")}/>
      )}
      {signOutFailed && <Notice tone={NoticeTone.Error} icon={CircleAlert} title={tAccount("signOutFailed")} isAlert/>}
      <ProfileCard session={session}/>
      <div className={`${CARD_CLASS} flex flex-col p-2`}>
        <SignOutRow signingOut={signingOut} disabled={submitting} onSignOut={signOut}/>
        <AccountDeletionSection
          session={session}
          online={context.online}
          googleReady={context.googleReady}
          appleScriptReady={context.appleScriptReady}
          onSubmittingChange={setSubmitting}
          onAccepted={onAccepted}
        />
      </div>
    </section>
  );
}
