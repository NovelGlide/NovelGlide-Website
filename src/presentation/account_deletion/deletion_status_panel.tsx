'use client';

import {ChevronRight, CircleAlert, CloudOff, Info} from "lucide-react";
import {CARD_CLASS, FILLED_BUTTON_CLASS, INPUT_CLASS, OUTLINED_BUTTON_CLASS} from "@/presentation/app_components/app_styles";
import {Notice, NoticeTone} from "@/presentation/app_components/notice";
import {useLocale, useTranslations} from "next-intl";
import {type FormEvent, useCallback, useEffect, useRef, useState} from "react";
import {type AccountDeletionConfig, AccountDeletionConfigReader} from "@/config/account_deletion_config";
import {AlternatesBuilder} from "@/i18n/alternates";
import {
  type DeletionRequestStatus,
  DeletionStatusFailureCode,
  DeletionRequestStatusRules,
} from "@/domain/deletion_request_status";
import {DeletionStatusError} from "@/domain/deletion_status_error";
import {deletionStatusRepository} from "@/domain/deletion_status_repository";
import {Spinner} from "@/presentation/account_deletion/account_components";

const accountDeletionConfigReader = new AccountDeletionConfigReader();

const alternatesBuilder = new AlternatesBuilder();

const deletionRequestStatusRules = new DeletionRequestStatusRules();

// Inlined at build time; null in a checkout without the Vercel env.
const CONFIG = accountDeletionConfigReader.readAccountDeletionConfig();

type View =
  // Before the hash and storage are read (the server renders this too).
  | {kind: "starting"}
  | {kind: "enterCode"}
  | {kind: "loading"; code: string}
  | {kind: "result"; code: string; status: DeletionRequestStatus}
  | {kind: "failed"; code: string}
  | {kind: "offline"; code: string};


// The message of a time line, by which time it shows.
enum StatusTimeLabel {
  Requested = "requestedAt",
  Completed = "completedAt",
}

// What a lookup came to: the view to show, and whether the remembered code is
// now of no use and goes.
type LookupOutcome = {view: View; forgetRemembered: boolean};

class StatusPageActions {
  // Puts the code in the address bar (after `#`, never sent to the server) so a
  // reload shows the same request; null clears it.
  showCodeInAddressBar(code: string | null) {
    const {pathname, search} = window.location;
    window.history.replaceState(null, "", `${pathname}${search}${code === null ? "" : deletionRequestStatusRules.deletionStatusHash(code)}`);
  }

  // Never throws: a failed lookup is a view too.
  async settleAsync(config: AccountDeletionConfig, code: string): Promise<LookupOutcome> {
    try {
      const status = await deletionStatusRepository.fetchStatus(config, code);
      return {
        view: {kind: "result", code, status},
        forgetRemembered: deletionRequestStatusRules.shouldForgetRememberedCode(status)
          && deletionStatusRepository.readRememberedCode() === code,
      };
    } catch (error) {
      return {view: this.isOffline(error) ? {kind: "offline", code} : {kind: "failed", code}, forgetRemembered: false};
    }
  }

  private isOffline(error: unknown): boolean {
    return error instanceof DeletionStatusError && error.code === DeletionStatusFailureCode.Network && !navigator.onLine;
  }
}

const statusPageActions = new StatusPageActions();

export default function DeletionStatusPanel() {
  const [view, setView] = useState<View>({kind: "starting"});
  const [rememberedCode, setRememberedCode] = useState<string | null>(null);
  // Ignores the answer to a lookup the reader has since moved on from.
  const lookupId = useRef(0);

  const lookUp = useCallback(async (code: string) => {
    if (CONFIG === null) {
      return;
    }
    const id = ++lookupId.current;
    if (!navigator.onLine) {
      setView({kind: "offline", code});
      return;
    }
    setView({kind: "loading", code});
    const outcome = await statusPageActions.settleAsync(CONFIG, code);
    if (id !== lookupId.current) {
      return;
    }
    if (outcome.forgetRemembered) {
      deletionStatusRepository.forgetCode();
      setRememberedCode(null);
    }
    setView(outcome.view);
  }, []);

  // A link's code wins; without one, the code this browser was asked to remember.
  const start = useCallback(() => {
    const remembered = deletionStatusRepository.readRememberedCode();
    setRememberedCode(remembered);
    const code = deletionRequestStatusRules.requestCodeFromHash(window.location.hash) ?? remembered;
    if (code === null) {
      lookupId.current++;
      setView({kind: "enterCode"});
    } else {
      void lookUp(code);
    }
  }, [lookUp]);

  useEffect(() => {
    if (CONFIG === null) {
      return;
    }
    start();
    window.addEventListener("hashchange", start);
    return () => window.removeEventListener("hashchange", start);
  }, [start]);

  // "Shows once you're back online": the lookup runs by itself on reconnect.
  const offlineCode = view.kind === "offline" ? view.code : null;
  useEffect(() => {
    if (offlineCode === null) {
      return;
    }
    const code = offlineCode;
    function onRetry() {
      void lookUp(code);
    }
    window.addEventListener("online", onRetry);
    return () => window.removeEventListener("online", onRetry);
  }, [offlineCode, lookUp]);

  function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = new FormData(event.currentTarget).get("code");
    const code = deletionRequestStatusRules.normalizeRequestCode(typeof input === "string" ? input : "");
    if (code === null) {
      // Cannot be a code at all: the same answer the backend would give.
      lookupId.current++;
      setView({kind: "result", code: "", status: {kind: "notFound"}});
      return;
    }
    statusPageActions.showCodeInAddressBar(code);
    void lookUp(code);
  }

  function forgetOnThisDevice() {
    deletionStatusRepository.forgetCode();
    setRememberedCode(null);
    // A code shown only because it was remembered goes with it.
    if (view.kind !== "starting" && view.kind !== "enterCode" && deletionRequestStatusRules.requestCodeFromHash(window.location.hash) === null) {
      lookupId.current++;
      setView({kind: "enterCode"});
    }
  }

  if (CONFIG === null) {
    return <NotYetAvailable />;
  }

  const driveDataLeft = view.kind === "result" && view.status.kind === "completed" && view.status.driveDataLeft;

  return (
    <div className="flex flex-col gap-6">
      <StatusBody view={view} onSubmitCode={submitCode} onRetry={(code) => void lookUp(code)} />

      {rememberedCode !== null && (
        <ForgetButton onForget={forgetOnThisDevice} />
      )}

      <DriveHelp driveDataLeft={driveDataLeft} />
    </div>
  );
}

function NotYetAvailable() {
  const tAccount = useTranslations("Account");
  return (
    <Notice tone={NoticeTone.Neutral} icon={Info} title={tAccount("notYetAvailable")}/>
  );
}

// The part of the page that answers the lookup, by what the lookup has come to.
function StatusBody({view, onSubmitCode, onRetry}: {
  view: View;
  onSubmitCode: (event: FormEvent<HTMLFormElement>) => void;
  onRetry: (code: string) => void;
}) {
  const t = useTranslations("AccountDeletionStatus");
  const tGeneral = useTranslations("General");
  switch (view.kind) {
    case "starting":
      // Locked until the page knows whether a code is already in hand.
      return <CodeForm onSubmit={onSubmitCode} isLocked />;
    case "loading":
      // The lookup page itself, with the code being looked up, locked, and
      // one status line under the button.
      return <CodeForm key={view.code} onSubmit={onSubmitCode} code={view.code} isLocked isLoading />;
    case "enterCode":
      return <CodeForm onSubmit={onSubmitCode} />;
    case "result":
      return <StatusResult status={view.status} onSubmitCode={onSubmitCode} />;
    case "failed":
      return (
        <Notice
          tone={NoticeTone.Error}
          icon={CircleAlert}
          title={t("failed")}
          action={{label: tGeneral("retry"), onAction: () => onRetry(view.code)}}
          isAlert
        />
      );
    case "offline":
      return (
        <Notice tone={NoticeTone.Neutral} icon={CloudOff} title={tGeneral("offline")} caption={t("offlineBody")}/>
      );
  }
}

function StatusResult({status, onSubmitCode}: {
  status: DeletionRequestStatus;
  onSubmitCode: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const t = useTranslations("AccountDeletionStatus");
  switch (status.kind) {
    case "notFound":
      return (
        <>
          <section role="status" className={`${CARD_CLASS} flex flex-col gap-2 p-6`}>
            <h3 className="text-xl font-bold text-on-surface">{t("notFoundTitle")}</h3>
          </section>
          {/* A code that found nothing may be mistyped: the form stays to try again. */}
          <CodeForm onSubmit={onSubmitCode} />
        </>
      );
    case "processing":
      return (
        <section role="status" className={`${CARD_CLASS} flex flex-col gap-2 p-6`}>
          <h3 className="text-xl font-bold text-on-surface">{t("processingTitle")}</h3>
          <p className="text-on-surface-variant">{t("processingBody")}</p>
          <StatusTime label={StatusTimeLabel.Requested} time={status.requestedAt} />
        </section>
      );
    case "completed":
      return (
        <section role="status" className={`${CARD_CLASS} flex flex-col gap-2 p-6`}>
          <h3 className="text-xl font-bold text-on-surface">{t("completedTitle")}</h3>
          <StatusTime label={StatusTimeLabel.Requested} time={status.requestedAt} />
          <StatusTime label={StatusTimeLabel.Completed} time={status.completedAt} />
        </section>
      );
  }
}

function StatusTime({label, time}: {label: StatusTimeLabel; time: Date}) {
  const t = useTranslations("AccountDeletionStatus");
  const locale = useLocale();
  const formatted = new Intl.DateTimeFormat(alternatesBuilder.toBcp47(locale), {dateStyle: "medium", timeStyle: "short"}).format(time);
  return <p className="text-sm text-on-surface-variant">{t(label, {time: formatted})}</p>;
}

function CodeForm({onSubmit, code, isLocked = false, isLoading = false}: {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  code?: string;
  isLocked?: boolean;
  isLoading?: boolean;
}) {
  const t = useTranslations("AccountDeletionStatus");
  const tAccount = useTranslations("Account");
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label htmlFor="deletion-request-code" className="font-bold text-on-surface">{tAccount("requestCode")}</label>
      <p className="text-sm text-on-surface-variant">{t("codeHint")}</p>
      <input
        id="deletion-request-code"
        name="code"
        required
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        defaultValue={code}
        readOnly={isLocked}
        className={`${INPUT_CLASS} font-mono uppercase`}
      />
      <button type="submit" disabled={isLocked} className={`${FILLED_BUTTON_CLASS} mt-1 w-full`}>{t("lookUp")}</button>
      {isLoading && (
        <p role="status" className="flex items-center justify-center gap-2 text-sm text-on-surface-variant">
          <Spinner/>
          {t("loading")}
        </p>
      )}
    </form>
  );
}

function ForgetButton({onForget}: {onForget: () => void}) {
  const t = useTranslations("AccountDeletionStatus");
  return (
    <div>
      <button type="button" onClick={onForget} className={OUTLINED_BUTTON_CLASS}>
        {t("forgetOnThisDevice")}
      </button>
    </div>
  );
}

// Always here, open by default when the backend says the request left Drive
// data behind. Keyed so a later lookup can open it again.
function DriveHelp({driveDataLeft}: {driveDataLeft: boolean}) {
  const t = useTranslations("AccountDeletionStatus");
  return (
    <details
      key={driveDataLeft ? "open" : "closed"}
      open={driveDataLeft}
      className={`group ${CARD_CLASS} px-6 py-4`}
    >
      {/* Our own arrow: each browser draws the native marker at its own size
          and gap. */}
      <summary className="flex list-none items-start gap-2 font-bold text-on-surface [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden size={20} className="mt-0.5 shrink-0 transition-transform group-open:rotate-90"/>
        {t("driveTitle")}
      </summary>
      <p className="mt-2 text-on-surface-variant">
        {/* The lead-in only when the backend says data was left behind; the
            steps alone otherwise. */}
        {driveDataLeft && `${t("driveNotDeleted")} `}
        {t("driveSteps")}
      </p>
    </details>
  );
}
