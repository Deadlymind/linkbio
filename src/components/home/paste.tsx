"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { plural, t } from "@/i18n";
import { iconSvg } from "@/lib/bio/icons";
import { type FoundHeading, type FoundLink, iconFor, isHeading, readLinks, shortUrl } from "@/lib/bio/links";
import type { PageDoc } from "@/lib/bio/types";
import { useLocale } from "@/use-locale";

/** A list as people really keep it: notes, Markdown, a table row, the same address twice. */
const sample = () =>
  [
    `${t("Sunday market, stall 7")}: https://example.com/market`,
    `- [${t("Jam recipes")}](https://example.com/jam)`,
    "https://www.youtube.com/@example",
    "instagram.com/example",
    `${t("Write to me")}, hello@example.com`,
    "https://example.com/market?utm_source=old-newsletter",
    t("ask Mo about the van"),
  ].join("\n");

/** Reads a pasted list with the same reader as the workspace, and shows what would come of it. */
export function Paste({ doc, onAdd }: { doc: PageDoc; onAdd: (entries: (FoundLink | FoundHeading)[]) => void }) {
  useLocale();
  const [own, setOwn] = useState<string | null>(null);
  const text = own ?? sample();
  const late = useDeferredValue(text);
  const { entries, skipped } = useMemo(() => readLinks(late, doc), [late, doc]);
  const fresh = entries.filter((one) => isHeading(one) || !one.double);
  const links = fresh.filter((one) => !isHeading(one)).length;
  return (
    <section className="paste-part" aria-labelledby="paste-title">
      <div className="paste-words">
        <h2 id="paste-title">Bring the links you have</h2>
        <p>Paste them the way they are: a note, a spreadsheet, bookmarks from a browser. They come out as buttons with names, and what is there twice is left out.</p>
      </div>
      <label className="paste-field">
        <span className="legend">Your list</span>
        <textarea className="input" rows={9} value={text} onChange={(event) => setOwn(event.target.value)} spellCheck={false} translate="no" dir="auto" />
      </label>
      <div className="paste-found">
        <p className="legend" aria-live="polite">
          {links ? plural(links, "{count} button for your page", "{count} buttons for your page") : t("No links found yet")}
        </p>
        <ul data-user-content="">
          {entries.map((one) =>
            isHeading(one) ? (
              <li key={one.id} className="found-heading">
                {one.heading}
              </li>
            ) : (
              <li key={one.id} className={one.double ? "is-double" : undefined}>
                <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconSvg(iconFor(one.title, one.url), { size: 21 }) }} />
                <span>
                  <strong>{one.title}</strong>
                  <small>{one.double === "list" ? t("Twice in the list, left out") : one.double === "page" ? t("Already on the page, left out") : shortUrl(one.url)}</small>
                </span>
              </li>
            ),
          )}
          {skipped.map((one) => (
            <li key={one.line} className="is-double">
              <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconSvg("circle-help", { size: 21 }) }} />
              <span>
                <strong>{one.line}</strong>
                <small>{one.reason}</small>
              </span>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-plum" onClick={() => onAdd(fresh)} disabled={!links}>
          {links ? plural(links, "Put {count} link on the page", "Put {count} links on the page") : t("Paste a link to begin")}
        </button>
      </div>
    </section>
  );
}
