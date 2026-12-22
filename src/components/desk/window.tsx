"use client";
import { X } from "lucide-react";
import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
import { t } from "@/i18n";

type Props = { title: string; onClose: () => void; className?: string; /** Next to the title. */ side?: ReactNode; children: ReactNode };

/** A window in front of the workspace. It is there only while it is open; closing it hands the focus back. */
export function Window({ title, onClose, className = "", side, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const outside = useRef(false);
  const id = useId();
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    // Runs before the element leaves the page, so the browser can still put the focus where it was.
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`window ${className}`}
      aria-labelledby={id}
      onClose={onClose}
      onPointerDown={(event) => {
        outside.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Only a press that began beside the window closes it, not a selection that ended there.
        if (outside.current && event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="window-in">
        <header className="window-head">
          <h2 id={id}>{title}</h2>
          {side}
          <button type="button" className="icon-button" aria-label={t("Close")} title={t("Close")} onClick={() => dialog.current?.close()}>
            <X size={24} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
