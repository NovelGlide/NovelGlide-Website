'use client';

import {useLocale, useTranslations} from "next-intl";
import {type FormEvent, useId, useState} from "react";
import {contactApiRepository} from "@/domain/contact_api_repository";
import {
  ContactCategory,
  ContactDevice,
  CONTACT_EMAIL_MAX_LENGTH,
  CONTACT_MESSAGE_MAX_LENGTH,
  CONTACT_NAME_MAX_LENGTH,
  ContactMessageParser,
} from "@/domain/contact_message";
import {ContactSendError, ContactSendFailureCode} from "@/domain/contact_send_error";
import {Check, CircleAlert, Info} from "lucide-react";
import {CARD_CLASS, FILLED_BUTTON_CLASS, INPUT_CLASS} from "@/presentation/app_components/app_styles";
import {Notice, NoticeTone} from "@/presentation/app_components/notice";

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

const FIELD_CLASS = INPUT_CLASS;
const OPTIONAL_CLASS = "ml-2 text-sm font-normal text-on-surface-variant";

// The app's ChoiceChip: 8 px corners and an outline until chosen, then the
// secondary container with a check in front.
const CHIP_CLASS =
  "inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-40";
const CHIP_SELECTED_CLASS = "border-transparent bg-secondary-container text-on-secondary-container";
const CHIP_IDLE_CLASS = "border-outline-variant text-on-surface-variant hover:bg-on-surface/5";

interface ChipOption {
  value: string;
  label: string;
}

interface ChoiceProps {
  labelId: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}

// The same fields, in the same order, as the app's feedback page.
export default function ContactForm() {
  const t = useTranslations("Contact");
  const locale = useLocale();
  const id = useId();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState("");
  const [message, setMessage] = useState("");
  const [device, setDevice] = useState("");
  const [status, setStatus] = useState<ContactFormStatus>({kind: "idle"});

  const configured = contactApiRepository.isConfigured;
  const submitting = status.kind === "submitting";
  // As in the app, sending needs a category and a message that is not only blanks.
  const canSend = configured && !submitting && category !== "" && message.trim() !== "";

  async function handleSubmitAsync(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The button is disabled until it can send; Enter in a field still submits.
    if (!canSend) {
      return;
    }
    const parsed = contactMessageParser.parseContactMessage({email, name, category, message, device});
    if (parsed === null) {
      setStatus({kind: "failed", code: ContactSendFailureCode.Invalid});
      return;
    }

    setStatus({kind: "submitting"});
    try {
      await contactApiRepository.sendAsync(parsed, locale);
      setStatus({kind: "sent"});
    } catch (error) {
      if (!(error instanceof ContactSendError)) {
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

  const emailHintId = `${id}-email-hint`;
  const messageCountId = `${id}-message-count`;

  return (
    <form onSubmit={handleSubmitAsync} className="flex flex-col gap-5">
      {!configured && <Notice tone={NoticeTone.Neutral} icon={Info} title={t("unconfigured")}/>}

      <div className="flex flex-col gap-2">
        <span id={`${id}-category`} className="font-semibold">{t("categoryLabel")}</span>
        <CategoryChips labelId={`${id}-category`} value={category} onChange={setCategory} disabled={submitting}/>
      </div>

      <div className="flex flex-col gap-2">
        <span id={`${id}-device`} className="font-semibold">
          {t("deviceTypeLabel")}
          <span className={OPTIONAL_CLASS}>{t("optional")}</span>
        </span>
        <DeviceChips labelId={`${id}-device`} value={device} onChange={setDevice} disabled={submitting}/>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-message`} className="font-semibold">
          {t("messageLabel")}
        </label>
        <textarea
          id={`${id}-message`}
          name="message"
          required
          rows={7}
          maxLength={CONTACT_MESSAGE_MAX_LENGTH}
          value={message}
          disabled={submitting}
          onChange={(event) => setMessage(event.target.value)}
          aria-describedby={messageCountId}
          className={`${FIELD_CLASS} resize-y`}
        />
        <p id={messageCountId} className="self-end text-sm text-on-surface-variant tabular-nums">
          {t("messageLength", {count: message.length, max: CONTACT_MESSAGE_MAX_LENGTH})}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-email`} className="font-semibold">
          {t("emailLabel")}
          <span className={OPTIONAL_CLASS}>{t("optional")}</span>
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          maxLength={CONTACT_EMAIL_MAX_LENGTH}
          value={email}
          disabled={submitting}
          onChange={(event) => setEmail(event.target.value)}
          aria-describedby={emailHintId}
          className={FIELD_CLASS}
        />
        <p id={emailHintId} className="text-sm text-on-surface-variant">{t("emailHint")}</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-name`} className="font-semibold">
          {t("nameLabel")}
          <span className={OPTIONAL_CLASS}>{t("optional")}</span>
        </label>
        <input
          id={`${id}-name`}
          name="name"
          type="text"
          autoComplete="nickname"
          maxLength={CONTACT_NAME_MAX_LENGTH}
          value={name}
          disabled={submitting}
          onChange={(event) => setName(event.target.value)}
          className={FIELD_CLASS}
        />
      </div>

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

function CategoryChips({labelId, value, onChange, disabled}: ChoiceProps) {
  const t = useTranslations("Contact");
  const options: ChipOption[] = Object.values(ContactCategory).map((key) => ({
    value: key,
    label: key === ContactCategory.Other ? t("other") : t(`category.${key}`),
  }));
  return <ChipGroup labelId={labelId} options={options} value={value} onChange={onChange} disabled={disabled}/>;
}

// Optional, so choosing the chosen device again clears it.
function DeviceChips({labelId, value, onChange, disabled}: ChoiceProps) {
  const t = useTranslations("Contact");
  const options: ChipOption[] = Object.values(ContactDevice).map((key) => ({
    value: key,
    label: key === ContactDevice.Other ? t("other") : t(`device.${key}`),
  }));
  return (
    <ChipGroup
      labelId={labelId}
      options={options}
      value={value}
      onChange={(next) => onChange(next === value ? "" : next)}
      disabled={disabled}
    />
  );
}

// One choice at most: a radio group drawn as the app's chips.
function ChipGroup({labelId, options, value, onChange, disabled}: ChoiceProps & {options: ChipOption[]}) {
  return (
    <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={`${CHIP_CLASS} ${option.value === value ? CHIP_SELECTED_CLASS : CHIP_IDLE_CLASS}`}
        >
          {option.value === value && <Check aria-hidden size={18}/>}
          {option.label}
        </button>
      ))}
    </div>
  );
}
