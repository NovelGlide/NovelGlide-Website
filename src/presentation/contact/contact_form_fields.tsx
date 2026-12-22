'use client';

import {CircleAlert} from "lucide-react";
import {useLocale, useTranslations} from "next-intl";
import {type FormEvent, useState} from "react";
import {contactApiRepository} from "@/domain/contact_api_repository";
import type {ContactFormDefinition} from "@/domain/contact_form_definition";
import {type ContactAnswer, type ContactAnswers, ContactMessageParser} from "@/domain/contact_message";
import {ContactSendError, ContactSendFailureCode} from "@/domain/contact_send_error";
import {CARD_CLASS, FILLED_BUTTON_CLASS} from "@/presentation/app_components/app_styles";
import {Notice, NoticeTone} from "@/presentation/app_components/notice";
import ContactFieldControl from "@/presentation/contact/contact_field_control";

const contactMessageParser = new ContactMessageParser();

type ContactFormStatus =
  | {kind: "idle"}
  | {kind: "submitting"}
  | {kind: "sent"}
  | {kind: "failed"; code: ContactSendFailureCode};

const FAILURE_MESSAGE_KEY: Record<ContactSendFailureCode, string> = {
  [ContactSendFailureCode.Invalid]: "errorInvalid",
  [ContactSendFailureCode.Network]: "errorNetwork",
  [ContactSendFailureCode.Unavailable]: "errorUnavailable",
};

// The form's fields, in the order the backend gives them, and the send button.
export default function ContactFormFields({form}: {form: ContactFormDefinition}) {
  const t = useTranslations("Contact");
  const locale = useLocale();

  const [answers, setAnswers] = useState<ContactAnswers>(new Map());
  // The fields the last attempt to send found wrong.
  const [invalidIds, setInvalidIds] = useState<ReadonlySet<string>>(new Set());
  const [status, setStatus] = useState<ContactFormStatus>({kind: "idle"});

  const submitting = status.kind === "submitting";
  const canSend = !submitting && contactMessageParser.isComplete(form, answers);

  function setAnswer(fieldId: string, answer: ContactAnswer) {
    // Its error goes once the reader changes the field.
    setInvalidIds((current) => new Set([...current].filter((id) => id !== fieldId)));
    setAnswers((current) => new Map(current).set(fieldId, answer));
  }

  async function handleSubmitAsync(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The button is disabled until it can send; Enter in a field still submits.
    if (!canSend) {
      return;
    }
    const parsed = contactMessageParser.parseContactMessage(form, answers);
    if (parsed.kind === "invalid") {
      setInvalidIds(parsed.fieldIds);
      setStatus({kind: "failed", code: ContactSendFailureCode.Invalid});
      return;
    }

    setStatus({kind: "submitting"});
    try {
      await contactApiRepository.sendAsync(parsed.answers, locale);
      setStatus({kind: "sent"});
    } catch (error) {
      if (!(error instanceof ContactSendError)) {
        // Never leave the form locked on "Sending", whatever went wrong.
        setStatus({kind: "failed", code: ContactSendFailureCode.Unavailable});
        throw error;
      }
      setStatus({kind: "failed", code: error.code});
    }
  }

  if (status.kind === "sent") {
    return (
      <section
        role="status"
        className={`${CARD_CLASS} p-6 text-center`}
      >
        <h3 className="text-xl font-bold text-on-surface">{t("sentTitle")}</h3>
        <p className="mt-2 text-on-surface-variant">{t("sentBody")}</p>
      </section>
    );
  }

  return (
    // noValidate: the browser's own check would stop a bad email before ours can
    // mark the field, and would word it in the browser's language.
    <form noValidate onSubmit={handleSubmitAsync} className="flex flex-col gap-5">
      {form.fields.map((field) => (
        <ContactFieldControl
          key={field.id}
          field={field}
          answer={answers.get(field.id)}
          onChange={(answer) => setAnswer(field.id, answer)}
          disabled={submitting}
          isInvalid={invalidIds.has(field.id)}
        />
      ))}

      {status.kind === "failed" && (
        <Notice tone={NoticeTone.Error} icon={CircleAlert} title={t(FAILURE_MESSAGE_KEY[status.code])} isAlert/>
      )}

      <button
        type="submit"
        disabled={!canSend}
        className={`${FILLED_BUTTON_CLASS} self-start`}
      >
        {submitting ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}
