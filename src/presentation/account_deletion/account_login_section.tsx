'use client';

import {CircleAlert, CircleUserRound, CloudOff, LogOut} from "lucide-react";
import {useTranslations} from "next-intl";
import {SignInProvider} from "@/domain/account_session";
import {
  FAILURE_MESSAGE_KEY,
  PROVIDER_NAME,
  type ReportedFailure,
  SignInButtons,
  Spinner,
} from "@/presentation/account_deletion/account_components";
import {Notice, NoticeTone} from "@/presentation/app_components/notice";

// Why the last sign-in did not sign in. The identity is checked with the
// backend first, as in the app: one with no account, one being deleted or one
// permanently suspended never signs in to Firebase.
export type LoginProblem =
  | {kind: "failure"; code: ReportedFailure}
  | {kind: "noAccount"; provider: SignInProvider}
  | {kind: "deleting"}
  | {kind: "permanentlySuspended"};

export type LoginContext = {
  online: boolean;
  googleReady: boolean;
  appleScriptReady: boolean;
  // The deletion result page, in the page's locale.
  statusPath: string;
  onGoogleIdToken: (idToken: string) => void;
  onApple: () => void;
  onGoogleFailure: () => void;
};

// The signed-out account page, laid out as the app's sign-in prompt: the
// icon, the title and why to sign in, centred; then the offline notice or,
// failing that, why the last sign-in did not go through; then the buttons, as
// wide as the notices, with one line under them while the account is checked.
// Offline outranks a failure, as in the app: the buttons are locked, so the
// notice says why.
export function LoginSection({problem, checking, hasSignedOut, context}: {
  problem: LoginProblem | null;
  checking: boolean;
  // Signed out from this page just now: a line says so, until the next sign-in.
  hasSignedOut: boolean;
  context: LoginContext;
}) {
  const t = useTranslations("AccountDeletion");
  const tAccount = useTranslations("Account");
  return (
    <section className="mx-auto flex w-full max-w-[400px] flex-col items-center gap-4 py-6">
      <CircleUserRound aria-hidden="true" size={48} className="text-primary"/>
      <h3 className="text-center text-2xl text-on-surface">{tAccount("signInTitle")}</h3>
      <p className="text-center text-base text-on-surface-variant">{t("intro")}</p>
      <LoginStatusNotice problem={problem} checking={checking} hasSignedOut={hasSignedOut} context={context}/>
      <SignInButtons
        providers={[SignInProvider.Google, SignInProvider.Apple]}
        isLocked={checking || !context.online}
        googleReady={context.googleReady}
        appleScriptReady={context.appleScriptReady}
        onGoogleIdToken={context.onGoogleIdToken}
        onApple={context.onApple}
        onGoogleFailure={context.onGoogleFailure}
      />
      {checking && <CheckingLine/>}
    </section>
  );
}

function LoginStatusNotice({problem, checking, hasSignedOut, context}: {
  problem: LoginProblem | null;
  checking: boolean;
  hasSignedOut: boolean;
  context: LoginContext;
}) {
  const tAccount = useTranslations("Account");
  if (!context.online) {
    return <LoginOfflineNotice/>;
  }
  if (problem !== null) {
    return <LoginProblemNotice problem={problem} statusPath={context.statusPath}/>;
  }
  return hasSignedOut && !checking
    ? <Notice tone={NoticeTone.Neutral} icon={LogOut} title={tAccount("signedOutBody")}/>
    : null;
}

function LoginOfflineNotice() {
  const tGeneral = useTranslations("General");
  const tAccount = useTranslations("Account");
  return (
    <Notice tone={NoticeTone.Neutral} icon={CloudOff} title={tGeneral("offline")} caption={tAccount("signInOfflineCaption")}/>
  );
}

function LoginProblemNotice({problem, statusPath}: {problem: LoginProblem; statusPath: string}) {
  const t = useTranslations("AccountDeletion");
  let title: string;
  switch (problem.kind) {
    case "failure":
      title = t(FAILURE_MESSAGE_KEY[problem.code]);
      break;
    case "noAccount":
      title = t("noAccount", {provider: PROVIDER_NAME[problem.provider]});
      break;
    case "deleting":
    case "permanentlySuspended":
      title = t(problem.kind);
  }
  return (
    <Notice tone={NoticeTone.Error} icon={CircleAlert} title={title} isAlert>
      {problem.kind === "deleting" && (
        // A full page load: the result page records no analytics.
        <a href={statusPath} className="mt-1 font-medium underline">{t("deletingStatusLink")}</a>
      )}
    </Notice>
  );
}

// The one line that says the account is being checked, under the buttons.
function CheckingLine() {
  const t = useTranslations("AccountDeletion");
  return (
    <p role="status" className="flex items-center justify-center gap-2 text-sm text-on-surface-variant">
      <Spinner/>
      {t("checking")}
    </p>
  );
}
