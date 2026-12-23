"use client";
import { useEffect, useRef, useState } from "react";
import { plural, t } from "@/i18n";
import { toast } from "@/kit";
import { clearKept, countKept, type Kept } from "@/lib/kept";
import { useLocale } from "@/use-locale";

/** Says what this browser keeps, and deletes it on request. There is no way back, so it asks once. */
export function SavedWork() {
  useLocale();
  const [kept, setKept] = useState<Kept | "unreadable" | null>(null);
  const ask = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let active = true;
    countKept().then(
      (found) => {
        if (active) setKept(found);
      },
      () => {
        if (active) setKept("unreadable");
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const clear = async () => {
    ask.current?.close();
    try {
      await clearKept();
      setKept({ pages: 0, classic: 0, home: false, looks: 0 });
      toast.success(t("Cleared the saved work"));
    } catch {
      toast.error(t("This browser did not let the page delete it. Clear the site data in your browser settings."));
    }
  };

  const found = kept && kept !== "unreadable" ? kept : null;
  const parts = found
    ? [
        found.pages ? plural(found.pages, "{count} page in the builder", "{count} pages in the builder") : "",
        found.classic ? plural(found.classic, "{count} page in the classic design", "{count} pages in the classic design") : "",
        found.home ? t("The page you dressed on the home page") : "",
        found.looks ? plural(found.looks, "{count} earlier look from Remix", "{count} earlier looks from Remix") : "",
      ].filter(Boolean)
    : [];
  return (
    <section className="saved-work" aria-labelledby="saved-title">
      <h2 id="saved-title">Saved in this browser</h2>
      {kept === null ? (
        <p>Looking…</p>
      ) : kept === "unreadable" ? (
        <p>This browser does not let the page look. Private windows often forbid it.</p>
      ) : parts.length ? (
        <ul data-user-content="">
          {parts.map((part) => (
            <li key={part}>{part}</li>
          ))}
        </ul>
      ) : (
        <p>Nothing. No pages and no earlier looks.</p>
      )}
      {parts.length ? (
        <button type="button" className="btn" onClick={() => ask.current?.showModal()}>
          Clear saved work
        </button>
      ) : null}
      <dialog ref={ask} className="ask" aria-labelledby="ask-title">
        <h2 id="ask-title">Delete all of it?</h2>
        <p>Pages that you did not download or back up are gone for good.</p>
        <div>
          <button type="button" className="btn" onClick={() => ask.current?.close()}>
            Keep it
          </button>
          <button type="button" className="btn btn-main" onClick={() => void clear()}>
            Delete everything
          </button>
        </div>
      </dialog>
    </section>
  );
}
