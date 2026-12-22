'use client';

import {Check} from "lucide-react";
import {useTranslations} from "next-intl";
import {useId} from "react";
import {
  type ContactEmailField,
  type ContactField,
  ContactFieldType,
  ContactFormRules,
  type ContactMultipleField,
  type ContactSingleField,
  type ContactTextField,
} from "@/domain/contact_form_definition";
import type {ContactAnswer} from "@/domain/contact_message";
import {INPUT_CLASS} from "@/presentation/app_components/app_styles";

const contactFormRules = new ContactFormRules();

// The feedback form's own name field: the browser may offer the reader's.
const NAME_FIELD_ID = "name";

const OPTIONAL_CLASS = "ml-2 text-sm font-normal text-on-surface-variant";
const DESCRIPTION_CLASS = "text-sm text-on-surface-variant";

// The app's ChoiceChip: 8 px corners and an outline until chosen, then the
// secondary container with a check in front.
const CHIP_CLASS =
  "inline-flex min-h-10 items-center gap-2 rounded-lg border px-4 py-2 text-left text-sm font-medium transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-40";
const CHIP_SELECTED_CLASS = "border-transparent bg-secondary-container text-on-secondary-container";
const CHIP_IDLE_CLASS = "border-outline-variant text-on-surface-variant hover:bg-on-surface/5";

interface ControlProps<Field extends ContactField> {
  field: Field;
  // undefined until the reader touches the field.
  answer: ContactAnswer | undefined;
  onChange: (answer: ContactAnswer) => void;
  disabled: boolean;
  // The last attempt to send found this field wrong.
  isInvalid: boolean;
}

// One field of the form: its title, the control its type asks for and its
// description.
export default function ContactFieldControl({field, answer, onChange, disabled, isInvalid}: ControlProps<ContactField>) {
  switch (field.type) {
    case ContactFieldType.Single:
    case ContactFieldType.Multiple:
      return <ChoiceControl field={field} answer={answer} onChange={onChange} disabled={disabled} isInvalid={isInvalid}/>;
    case ContactFieldType.Text:
    case ContactFieldType.Email:
      return <TextControl field={field} answer={answer} onChange={onChange} disabled={disabled} isInvalid={isInvalid}/>;
  }
}

function OptionalMark({field}: {field: ContactField}) {
  const t = useTranslations("Contact");
  return field.required ? null : <span className={OPTIONAL_CLASS}>{t("optional")}</span>;
}

// The options as the app's chips: a radio group for one choice, checkboxes for
// several.
function ChoiceControl({field, answer, onChange, disabled, isInvalid}: ControlProps<ContactSingleField | ContactMultipleField>) {
  const id = useId();
  const isMultiple = field.type === ContactFieldType.Multiple;
  const selected = typeof answer === "string" ? [answer] : (answer ?? []);
  const isFull = isMultiple && selected.length >= field.maxSelections;
  const descriptionId = field.description === null ? undefined : `${id}-description`;

  function toggleOption(code: string) {
    const isSelected = selected.includes(code);
    if (isMultiple) {
      onChange(isSelected ? selected.filter((other) => other !== code) : [...selected, code]);
    } else {
      // Choosing the chosen option of an optional field again clears it.
      onChange(isSelected && !field.required ? "" : code);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-title`} className="font-semibold">
        {field.title}
        <OptionalMark field={field}/>
      </span>
      <div
        role={isMultiple ? "group" : "radiogroup"}
        aria-labelledby={`${id}-title`}
        aria-describedby={descriptionId}
        aria-invalid={isInvalid}
        className="flex flex-wrap gap-2"
      >
        {field.options.map(({code, label}) => {
          const isSelected = selected.includes(code);
          return (
            <button
              key={code}
              type="button"
              role={isMultiple ? "checkbox" : "radio"}
              aria-checked={isSelected}
              disabled={disabled || (isFull && !isSelected)}
              onClick={() => toggleOption(code)}
              className={`${CHIP_CLASS} ${isSelected ? CHIP_SELECTED_CLASS : CHIP_IDLE_CLASS}`}
            >
              {isSelected && <Check aria-hidden size={18} className="shrink-0"/>}
              {label}
            </button>
          );
        })}
      </div>
      {field.description !== null && <p id={descriptionId} className={DESCRIPTION_CLASS}>{field.description}</p>}
    </div>
  );
}

function TextControl({field, answer, onChange, disabled, isInvalid}: ControlProps<ContactTextField | ContactEmailField>) {
  const t = useTranslations("Contact");
  const id = useId();
  const value = typeof answer === "string" ? answer : "";
  const isMultiline = field.type === ContactFieldType.Text && contactFormRules.isMultiline(field);
  const isEmail = field.type === ContactFieldType.Email;
  const autoComplete = isEmail ? "email" : field.id === NAME_FIELD_ID ? "nickname" : undefined;
  const descriptionId = field.description === null ? null : `${id}-description`;
  const errorId = isInvalid && isEmail ? `${id}-error` : null;
  const countId = isMultiline ? `${id}-count` : null;
  const inputClass = `${INPUT_CLASS} aria-invalid:border-error aria-invalid:focus:border-error aria-invalid:focus:ring-error`;
  const shared = {
    id,
    name: field.id,
    required: field.required,
    maxLength: field.maxLength,
    value,
    disabled,
    "aria-invalid": isInvalid,
    "aria-describedby": [errorId, descriptionId, countId].filter((describedBy) => describedBy !== null).join(" ") || undefined,
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {field.title}
        <OptionalMark field={field}/>
      </label>
      {isMultiline ? (
        <textarea {...shared} rows={7} onChange={(event) => onChange(event.target.value)} className={`${inputClass} resize-y`}/>
      ) : (
        <input
          {...shared}
          type={isEmail ? "email" : "text"}
          autoComplete={autoComplete}
          onChange={(event) => onChange(event.target.value)}
          className={inputClass}
        />
      )}
      {countId !== null && (
        <p id={countId} className="self-end text-sm text-on-surface-variant tabular-nums">
          {t("messageLength", {count: value.length, max: field.maxLength})}
        </p>
      )}
      {errorId !== null && <p id={errorId} className="text-sm text-error">{t("emailInvalid")}</p>}
      {descriptionId !== null && <p id={descriptionId} className={DESCRIPTION_CLASS}>{field.description}</p>}
    </div>
  );
}
