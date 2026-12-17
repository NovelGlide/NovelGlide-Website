'use client';

import {CircleAlert, CircleCheck, CloudOff, Trash2, TriangleAlert} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {useCallback, useEffect, useState, useSyncExternalStore} from "react";
import {DeletionSubmitError} from "@/domain/deletion_submit_error";
import {
  APP_STORE_SUBSCRIPTIONS_URL,
  BillingStore,
  type DeletionCheck,
  type DeletionSubmitFailure,
  PLAY_SUBSCRIPTIONS_URL,
  AccountDeletionRules,
} from "@/domain/account_deletion";
import {type AccountSession, AccountSessionFailureCode} from "@/domain/account_session";
import {AccountSessionError} from "@/domain/account_session_error";
import {accountSessionRepository} from "@/domain/account_session_repository";
import {DeletionRequestStatusRules} from "@/domain/deletion_request_status";
import {deletionStatusRepository} from "@/domain/deletion_status_repository";
import {deletionSwitchRepository} from "@/domain/deletion_switch_repository";
import {AlternatesBuilder} from "@/i18n/alternates";
import {
  accountPageSupport,
  CONFIG,
  FAILURE_MESSAGE_KEY,
  ActionRow,
  type ReportedFailure,
  SignInButtons,
  Spinner,
} from "@/presentation/account_deletion/account_components";
import {Notice, NoticeTone} from "@/presentation/app_components/notice";
import {AppDialog} from "@/presentation/app_components/app_dialog";
import {DANGER_BUTTON_CLASS, FILLED_BUTTON_CLASS, TEXT_BUTTON_CLASS, TONAL_BUTTON_CLASS} from "@/presentation/app_components/app_styles";

const alternatesBuilder = new AlternatesBuilder();

const deletionRequestStatusRules = new DeletionRequestStatusRules();

const accountDeletionRules = new AccountDeletionRules();

type ReadyCheck = Extract<DeletionCheck, {kind: "ready"}>;

// Why a submit came back to the confirm step. Both show Account.deleteFailed:
// the reader is not told whether it timed out (Kai: no error details).
enum SubmitFailure {
  Timeout = "timeout",
  Failed = "failed",
}

// The deletion section of the account page, for the signed-in account.
type Step =
  // Reading the checks the confirm step needs.
  | {kind: "working"}
  // The checks could not be read; trying again may work.
  | {kind: "checkFailed"; failure: ReportedFailure}
  // A renewing subscription, or one not confirmed, blocks it.
  | {kind: "subscriptionRenewing"; store: BillingStore | null}
  | {kind: "subscriptionUnknown"}
  // A renewal payment that has not gone through (grace period, or the store
  // still retrying the charge): paying or cancelling in the store unblocks it.
  | {kind: "paymentPending"; store: BillingStore | null}
  | {kind: "confirm"; check: ReadyCheck; failure: SubmitFailure | null}
  // More than five minutes since sign-in: sign in again, then the submit goes on.
  | {kind: "reauthenticate"; check: ReadyCheck; failure: ReportedFailure | null}
  | {kind: "submitting"; check: ReadyCheck};

class AccountDeletionSteps {
  // The step a failed submit leads back to.
  stepForSubmitFailure(check: ReadyCheck, failure: DeletionSubmitFailure): Step {
    switch (failure.kind) {
      case "reauthenticate":
        return {kind: "reauthenticate", check, failure: null};
      case "subscriptionRenewing":
        return {kind: "subscriptionRenewing", store: failure.store};
      case "paymentPending":
        return {kind: "paymentPending", store: failure.store};
      case "timeout":
        return {kind: "confirm", check, failure: SubmitFailure.Timeout};
      case "failed":
        return {kind: "confirm", check, failure: SubmitFailure.Failed};
    }
  }

  stepForCheck(check: DeletionCheck): Step {
    switch (check.kind) {
      case "subscriptionRenewing":
        return {kind: "subscriptionRenewing", store: check.store};
      case "paymentPending":
        return {kind: "paymentPending", store: check.store};
      case "subscriptionUnknown":
        return {kind: "subscriptionUnknown"};
      case "ready":
        return {kind: "confirm", check, failure: null};
    }
  }

  // A thrown check, as the failure to show.
  failureOf(error: unknown): ReportedFailure {
    const code = error instanceof AccountSessionError ? error.code : AccountSessionFailureCode.Unavailable;
    return code === AccountSessionFailureCode.Cancelled ? AccountSessionFailureCode.Unavailable : code;
  }

  // What the subscription dialog says: a renewal still on, or a renewal payment
  // not through. Billed by neither store the copy covers: a store-neutral line.
  blockedMessageKey(step: Step): string {
    if (step.kind === "subscriptionRenewing") {
      return step.store === BillingStore.AppStore
        ? "renewingAppStore"
        : step.store === BillingStore.PlayStore ? "renewingPlay" : "renewingUnknownStore";
    }
    if (step.kind === "paymentPending") {
      return step.store === BillingStore.AppStore
        ? "paymentPendingAppStore"
        : step.store === BillingStore.PlayStore ? "paymentPendingPlay" : "paymentPendingUnknownStore";
    }
    return "";
  }

  // Why the row cannot be tapped, or null when it can.
  subtitleKey(step: Step, isClosed: boolean, isLoading: boolean): string | null {
    if (isClosed) {
      return "notYetAvailable";
    }
    if (isLoading || step.kind === "working") {
      return "checking";
    }
    if (step.kind === "checkFailed") {
      return FAILURE_MESSAGE_KEY[step.failure];
    }
    return step.kind === "subscriptionUnknown" ? "subscriptionUnknown" : null;
  }
}

const accountDeletionSteps = new AccountDeletionSteps();

// The link to the store's subscription page, where the reader cancels or
// pays, labelled with the store's name. Billed by neither store the copy
// covers (`store` null): no link.
function StoreSubscriptionsButton({store}: {store: BillingStore | null}) {
  const t = useTranslations("AccountDeletion");
  const url = store === BillingStore.AppStore
    ? APP_STORE_SUBSCRIPTIONS_URL
    : store === BillingStore.PlayStore ? PLAY_SUBSCRIPTIONS_URL : null;
  if (url === null) {
    return null;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={FILLED_BUTTON_CLASS}>
      {t(store === BillingStore.AppStore ? "goToAppStore" : "goToPlay")}
    </a>
  );
}

// What the parts of the section need from it.
type StepContext = {
  session: AccountSession;
  online: boolean;
  googleReady: boolean;
  appleScriptReady: boolean;
  formatDate: (time: Date) => string;
  setStep: (step: Step) => void;
  retry: () => void;
  reauthenticate: (check: ReadyCheck, attempt: () => Promise<number>) => Promise<void>;
  onDeleteClick: (check: ReadyCheck) => void;
  closeDialog: () => void;
};

// The account page's "Delete account" row, as in the app's actions card, and
// the dialogs it opens: the subscription that still blocks it (with the link
// to the store), or the confirmation (scope, warnings, the acknowledgement,
// signing in again when the sign-in is too old). Why it cannot be tapped
// (being checked, not readable, not yet available, offline) is its subtitle.
export default function AccountDeletionSection({session, online, googleReady, appleScriptReady, onSubmittingChange, onAccepted}: {
  session: AccountSession;
  online: boolean;
  googleReady: boolean;
  appleScriptReady: boolean;
  // While a request is being sent, signing out waits.
  onSubmittingChange: (submitting: boolean) => void;
  // Accepted: the page is signed out and shows the request code.
  onAccepted: (requestCode: string | null) => void;
}) {
  const locale = useLocale();
  const [step, setStep] = useState<Step>({kind: "working"});
  // The Remote Config switch (deletion_switch.ts); null while it is read.
  const [open, setOpen] = useState<boolean | null>(null);
  // Bumped by "try again" to read the checks once more.
  const [attempt, setAttempt] = useState(0);
  // Whether the row's dialog is up.
  const [isDialogOpen, setDialogOpen] = useState(false);

  useEffect(() => (CONFIG === null ? undefined : accountPageSupport.watchSwitch(CONFIG, setOpen)), []);

  useEffect(() => {
    onSubmittingChange(step.kind === "submitting");
  }, [step.kind, onSubmittingChange]);

  // The checks the confirmation needs, once the deletion is open.
  useEffect(() => {
    if (open !== true) {
      return;
    }
    let active = true;
    setStep({kind: "working"});
    accountSessionRepository.checkDeletion().then((check) => {
      if (active) {
        setStep(accountDeletionSteps.stepForCheck(check));
      }
    }, (error: unknown) => {
      if (active) {
        setStep({kind: "checkFailed", failure: accountDeletionSteps.failureOf(error)});
      }
    });
    return () => {
      active = false;
    };
  }, [open, attempt]);

  function formatDate(time: Date) {
    return new Intl.DateTimeFormat(alternatesBuilder.toBcp47(locale), {dateStyle: "long", timeStyle: "short"}).format(time);
  }

  const submit = useCallback(async (check: ReadyCheck) => {
    if (CONFIG === null) {
      return;
    }
    setStep({kind: "submitting", check});
    // Re-reads the switch first: a sign-in popup opened before it was closed
    // can finish after, and the live connection may be blocked.
    const isOpen = await deletionSwitchRepository.isOpenAsync(CONFIG);
    setOpen(isOpen);
    if (!isOpen) {
      setDialogOpen(false);
      setStep({kind: "confirm", check, failure: null});
      return;
    }
    try {
      const requestCode = await accountSessionRepository.requestDeletion();
      // Accepted: the product signs the page out right away.
      await accountSessionRepository.signOut().catch((error: unknown) => {
        console.warn("Signing out failed", error);
      });
      onAccepted(requestCode);
    } catch (error) {
      const failure = error instanceof DeletionSubmitError ? error.failure : {kind: "failed" as const};
      const next = accountDeletionSteps.stepForSubmitFailure(check, failure);
      setStep(next);
      // A subscription found at the last moment gets its own dialog.
      setDialogOpen(next.kind === "confirm" || next.kind === "reauthenticate");
    }
  }, [onAccepted]);

  // Signs in again, then submits: the reader already confirmed.
  const reauthenticate = useCallback(async (check: ReadyCheck, signInAgain: () => Promise<number>) => {
    setStep({kind: "submitting", check});
    try {
      await signInAgain();
      await submit(check);
    } catch (error) {
      const code = error instanceof AccountSessionError ? error.code : AccountSessionFailureCode.Unavailable;
      setStep(code === AccountSessionFailureCode.Cancelled
        ? {kind: "reauthenticate", check, failure: null}
        : {kind: "reauthenticate", check, failure: code});
    }
  }, [submit]);

  function onDeleteClick(check: ReadyCheck) {
    if (accountDeletionRules.needsReauthentication(session.signedInAt, Date.now())) {
      setStep({kind: "reauthenticate", check, failure: null});
    } else {
      void submit(check);
    }
  }

  const context: StepContext = {
    session,
    online,
    googleReady,
    appleScriptReady,
    formatDate,
    setStep,
    retry: () => setAttempt((count) => count + 1),
    reauthenticate,
    onDeleteClick,
    closeDialog: () => setDialogOpen(false),
  };

  // Not set up, or switched off: the row says so and opens nothing. A request
  // sent before the switch closed that comes back failed keeps its dialog.
  const isClosed = CONFIG === null || open === false;
  return (
    <>
      <DeleteRow step={step} isClosed={isClosed} isLoading={open === null} context={context} onOpen={() => setDialogOpen(true)}/>
      <BlockedDialog step={step} open={isDialogOpen} context={context}/>
      <ConfirmDialog step={step} open={isDialogOpen} context={context}/>
    </>
  );
}


function DeleteRow({step, isClosed, isLoading, context, onOpen}: {
  step: Step;
  isClosed: boolean;
  isLoading: boolean;
  context: StepContext;
  onOpen: () => void;
}) {
  const t = useTranslations("AccountDeletion");
  const tAccount = useTranslations("Account");
  const tGeneral = useTranslations("General");
  const key = accountDeletionSteps.subtitleKey(step, isClosed, isLoading);
  // notYetAvailable lives in Account; the rest in AccountDeletion.
  const subtitle = key === null ? undefined : key === "notYetAvailable" ? tAccount(key) : t(key);
  return (
    <ActionRow
      icon={Trash2}
      title={t("title")}
      subtitle={subtitle}
      isDanger
      disabled={key !== null || !context.online}
      onClick={onOpen}
      trailing={<DeleteRowTrailing step={step} isClosed={isClosed} retryLabel={tGeneral("retry")} onRetry={context.retry}/>}
    />
  );
}

function DeleteRowTrailing({step, isClosed, retryLabel, onRetry}: {
  step: Step;
  isClosed: boolean;
  retryLabel: string;
  onRetry: () => void;
}) {
  if (isClosed) {
    return null;
  }
  if (step.kind === "checkFailed") {
    return <button type="button" onClick={onRetry} className={TEXT_BUTTON_CLASS}>{retryLabel}</button>;
  }
  return step.kind === "working" || step.kind === "submitting"
    ? <span className="px-4 text-on-surface-variant"><Spinner/></span>
    : null;
}

// A renewal still on, or its payment not through: only the store can change
// that, so the dialog says so and links there, as the app's does.
function BlockedDialog({step, open, context}: {step: Step; open: boolean; context: StepContext}) {
  const t = useTranslations("AccountDeletion");
  const tGeneral = useTranslations("General");
  const isBlocked = step.kind === "subscriptionRenewing" || step.kind === "paymentPending";
  return (
    <AppDialog
      open={open && isBlocked}
      title={t("title")}
      onClose={context.closeDialog}
      actions={(
        <>
          <button type="button" onClick={context.closeDialog} className={TEXT_BUTTON_CLASS}>{tGeneral("close")}</button>
          {isBlocked && <StoreSubscriptionsButton store={step.store}/>}
        </>
      )}
    >
      <p>{isBlocked ? t(accountDeletionSteps.blockedMessageKey(step)) : ""}</p>
    </AppDialog>
  );
}

// 「確認」, or signing in again before the request when the sign-in is too old.
function ConfirmDialog({step, open, context}: {step: Step; open: boolean; context: StepContext}) {
  const t = useTranslations("AccountDeletion");
  const isConfirming = step.kind === "confirm" || step.kind === "submitting" || step.kind === "reauthenticate";
  // Ticked in the dialog, never on the receipt's checkbox (the product keeps
  // the two apart); cleared each time the dialog opens.
  const [acknowledged, setAcknowledged] = useState(false);
  useEffect(() => {
    if (open) {
      setAcknowledged(false);
    }
  }, [open]);
  const ack = {acknowledged, setAcknowledged};
  return (
    <AppDialog
      open={open && isConfirming}
      title={t("confirmTitle")}
      onClose={context.closeDialog}
      isDismissible={step.kind !== "submitting"}
      actions={isConfirming ? <ConfirmActions step={step} context={context} acknowledged={acknowledged}/> : null}
    >
      {isConfirming && <ConfirmBody step={step} context={context} ack={ack}/>}
    </AppDialog>
  );
}

type Acknowledgement = {acknowledged: boolean; setAcknowledged: (acknowledged: boolean) => void};

function ConfirmBody({step, context, ack}: {step: Step; context: StepContext; ack: Acknowledgement}) {
  if (step.kind === "reauthenticate") {
    return <ReauthenticateBody step={step} context={context}/>;
  }
  if (step.kind !== "confirm" && step.kind !== "submitting") {
    return null;
  }
  return (
    <ConfirmStep
      check={step.check}
      failure={step.kind === "confirm" ? step.failure : null}
      submitting={step.kind === "submitting"}
      online={context.online}
      formatDate={context.formatDate}
      ack={ack}
    />
  );
}

// Cancel, and the delete button once the reader has ticked the acknowledgement
// in the dialog.
function ConfirmActions({step, context, acknowledged}: {step: Step; context: StepContext; acknowledged: boolean}) {
  const t = useTranslations("AccountDeletion");
  const tGeneral = useTranslations("General");
  const submitting = step.kind === "submitting";
  return (
    <>
      <button type="button" onClick={context.closeDialog} disabled={submitting} className={TEXT_BUTTON_CLASS}>
        {tGeneral("cancel")}
      </button>
      {step.kind !== "reauthenticate" && (
        <button
          type="button"
          onClick={() => {
            if (step.kind === "confirm") {
              context.onDeleteClick(step.check);
            }
          }}
          disabled={!acknowledged || submitting || !context.online}
          aria-busy={submitting}
          className={DANGER_BUTTON_CLASS}
        >
          {submitting && <Spinner/>}
          {t("deleteButton")}
        </button>
      )}
    </>
  );
}

function ReauthenticateBody({step, context}: {step: Extract<Step, {kind: "reauthenticate"}>; context: StepContext}) {
  const t = useTranslations("AccountDeletion");
  return (
    <>
      <p>{t("reauthenticatePrompt")}</p>
      {step.failure !== null && (
        <Notice tone={NoticeTone.Error} icon={CircleAlert} title={t(FAILURE_MESSAGE_KEY[step.failure])} isAlert/>
      )}
      <SignInButtons
        providers={context.session.linkedProviders}
        isLocked={!context.online}
        googleReady={context.googleReady}
        appleScriptReady={context.appleScriptReady}
        onGoogleIdToken={(idToken) => void context.reauthenticate(step.check,
          () => accountSessionRepository.reauthenticateWithGoogle(idToken))}
        onApple={() => void context.reauthenticate(step.check,
          () => accountSessionRepository.reauthenticateWithApple())}
        onGoogleFailure={() => context.setStep({...step, failure: AccountSessionFailureCode.SignInFailed})}
      />
    </>
  );
}

// Scope, warnings and the acknowledgement; the delete button is in the
// dialog's actions.
function ConfirmStep({check, failure, submitting, online, formatDate, ack}: {
  check: ReadyCheck;
  failure: SubmitFailure | null;
  submitting: boolean;
  online: boolean;
  formatDate: (time: Date) => string;
  ack: Acknowledgement;
}) {
  const t = useTranslations("AccountDeletion");
  const tAccount = useTranslations("Account");
  const tGeneral = useTranslations("General");
  return (
    <>
      <p>{t("scope")}</p>
      <p>{t("timing")}</p>
      {check.losesProOrCredits && <p>{t("losesProOrCredits")}</p>}
      {check.suspension !== null && <SuspensionNotice suspension={check.suspension} formatDate={formatDate}/>}
      {!online && <Notice tone={NoticeTone.Neutral} icon={CloudOff} title={tGeneral("offline")} caption={tAccount("deleteOfflineCaption")}/>}
      {failure !== null && <Notice tone={NoticeTone.Error} icon={CircleAlert} title={tAccount("deleteFailed")} isAlert/>}
      <label className="flex items-start gap-3 text-on-surface">
        <input
          type="checkbox"
          checked={ack.acknowledged}
          disabled={submitting}
          onChange={(event) => ack.setAcknowledged(event.target.checked)}
          className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-primary"
        />
        <span>{t("acknowledge")}</span>
      </label>
    </>
  );
}

// The warning that deleting the account does not lift a suspension.
function SuspensionNotice({suspension, formatDate}: {
  suspension: NonNullable<ReadyCheck["suspension"]>;
  formatDate: (time: Date) => string;
}) {
  const t = useTranslations("AccountDeletion");
  return (
    <Notice
      tone={NoticeTone.Warning}
      icon={TriangleAlert}
      title={suspension.endsAt === null
        ? t("suspendedRiskPermanent")
        : t("suspendedRisk", {date: formatDate(suspension.endsAt)})}
    />
  );
}

// 「受理」: the request code, the "remember" checkbox and the result link.
export function AcceptedStep({requestCode, statusPath}: {requestCode: string | null; statusPath: string}) {
  const t = useTranslations("AccountDeletion");
  const tAccount = useTranslations("Account");
  // Off by default: a shared computer should not keep the code.
  const [remember, setRemember] = useState(false);

  function onRememberChange(checked: boolean) {
    setRemember(checked);
    if (requestCode === null) {
      return;
    }
    if (checked) {
      deletionStatusRepository.rememberCode(requestCode);
    } else {
      deletionStatusRepository.forgetCode();
    }
  }

  // A full page load (a plain link): the result page records no analytics.
  const resultHref = requestCode === null ? statusPath : `${statusPath}${deletionRequestStatusRules.deletionStatusHash(requestCode)}`;

  return (
    <section role="status" className="mx-auto flex w-full max-w-[400px] flex-col items-center gap-4 py-6">
      <CircleCheck aria-hidden="true" size={48} className="text-primary"/>
      <h3 className="text-center text-2xl text-on-surface">{t("acceptedTitle")}</h3>
      <p className="text-center text-base text-on-surface-variant">{t("acceptedBody")}</p>
      {requestCode !== null && (
        // Full width, so the box lines up with the text above it on both
        // sides; the section's items-start would otherwise shrink it to fit.
        <div className="flex w-full flex-col gap-2">
          <p className="text-sm text-on-surface-variant">{tAccount("requestCode")}</p>
          {/* Concentric corners: the box's radius (28px) is the copy button's
              (20px, a stadium 40px high) plus the 8px between them. The code
              sits 24px from the left, the box's own padding. */}
          <div className="flex items-center justify-between gap-4 rounded-[28px] bg-surface-container p-2 pl-6">
            {/* The code is all capitals and digits, which sit above the middle
                of the font's line box (it keeps room for descenders). Nudging
                it down 0.125em puts the glyphs on the button's center line. */}
            {/* -mr cancels the letter-spacing after the last character, which
                would otherwise widen the gap to the button. */}
            <p className="-mr-[0.1em] translate-y-[0.125em] font-mono text-2xl font-bold leading-none tracking-widest text-on-surface">
              {requestCode}
            </p>
            <CopyButton text={requestCode}/>
          </div>
          <label className="flex items-start gap-3 text-on-surface">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => onRememberChange(event.target.checked)}
              className="mt-0.5 h-[18px] w-[18px] shrink-0 accent-primary"
            />
            <span>{t("rememberCode")}</span>
          </label>
        </div>
      )}
      <a href={resultHref} className={`${FILLED_BUTTON_CLASS} w-full`}>
        {t("viewResult")}
      </a>
    </section>
  );
}

// Copies [text]; says so for a moment. Hidden where the browser has no
// clipboard (an insecure origin): the code is still there to select.
function CopyButton({text}: {text: string}) {
  const t = useTranslations("AccountDeletion");
  const [copied, setCopied] = useState(false);
  const canCopy = useSyncExternalStore(
    () => () => undefined,
    () => typeof navigator.clipboard?.writeText === "function",
    () => false,
  );

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!canCopy) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => setCopied(true), () => undefined);
      }}
      className={`${TONAL_BUTTON_CLASS} min-w-24 px-4`}
    >
      <CopyIcon/>
      <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
    </button>
  );
}

function CopyIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2">
      <rect x="9" y="9" width="12" height="12" rx="2"/>
      <path d="M5 15V5a2 2 0 0 1 2-2h10"/>
    </svg>
  );
}
