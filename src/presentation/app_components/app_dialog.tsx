'use client';

import {type ReactNode, useEffect, useRef} from "react";

// The app's AlertDialog: a modal on surfaceContainerHigh with 28 px corners,
// a headline, the content and the actions at the bottom right. A native
// <dialog>, so focus stays inside and Escape closes it (onClose), unless
// [isDismissible] is false while something is under way.
export function AppDialog({open, title, children, actions, onClose, isDismissible = true}: {
  open: boolean;
  title: string;
  children: ReactNode;
  actions: ReactNode;
  onClose: () => void;
  isDismissible?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (element === null) {
      return;
    }
    if (open && !element.open) {
      element.showModal();
    } else if (!open && element.open) {
      element.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        if (isDismissible) {
          onClose();
        }
      }}
      className={
        "m-auto w-[calc(100%-3rem)] max-w-md rounded-[28px] bg-surface-container-high p-6 text-on-surface " +
        "backdrop:bg-black/40"
      }
    >
      <h2 className="mb-4 text-2xl text-on-surface">{title}</h2>
      <div className="flex flex-col gap-4 text-sm text-on-surface-variant">{children}</div>
      <div className="mt-6 flex flex-wrap items-center justify-end gap-2">{actions}</div>
    </dialog>
  );
}
