import type {LucideIcon} from "lucide-react";
import {createElement, type ReactNode} from "react";

// The app's notice banner (NoticeWidget): a tinted box with 24 px corners, an
// icon, a title, an optional caption and an optional action under the text,
// at the end (under it, so a long label never squeezes the text). The
// tone is the severity: neutral for what only informs (offline, not yet
// available), warning for a caution, error for what went wrong.
export enum NoticeTone {
  Neutral = "neutral",
  Warning = "warning",
  Error = "error",
}

const TONE_CLASS: Record<NoticeTone, string> = {
  [NoticeTone.Neutral]: "bg-secondary-container text-on-secondary-container",
  [NoticeTone.Warning]: "bg-warning-container text-on-warning-container",
  [NoticeTone.Error]: "bg-error-container text-on-error-container",
};

export function Notice({tone, icon, title, caption, children, action, isAlert = false}: {
  tone: NoticeTone;
  icon: LucideIcon;
  title: string;
  caption?: string;
  // A link or other content under the text.
  children?: ReactNode;
  // A text button under the text, at the end, in the notice's own colour.
  action?: {label: string; onAction: () => void};
  // Announced at once: a failure the reader has just met.
  isAlert?: boolean;
}) {
  return (
    <div
      role={isAlert ? "alert" : "status"}
      className={`flex w-full gap-4 rounded-3xl p-4 ${action === undefined ? "items-center" : "items-start"} ${TONE_CLASS[tone]}`}
    >
      {createElement(icon, {"aria-hidden": true, size: 24, className: "shrink-0"})}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
        <p>{title}</p>
        {caption !== undefined && <p className="text-xs opacity-80">{caption}</p>}
        {children}
        {action !== undefined && (
          <button
            type="button"
            onClick={action.onAction}
            className="-mr-3 -mb-2 inline-flex h-10 items-center self-end rounded-full px-3 text-sm font-medium hover:bg-black/5"
          >
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
