"use client";
import { plural, t } from "@/i18n";
import { iconSvg } from "@/lib/bio/icons";
import { iconFor, isHeading, type LinkList, shortUrl } from "@/lib/bio/links";

/** Nobody reads further down, and thousands of rows would make typing slow. */
const SHOWN = 150;

/** What was read from a pasted list: buttons to be, and lines that stay behind with the reason. */
export function Found({ list: { entries, skipped }, left }: { list: LinkList; /** Links that are there already stay out. */ left: boolean }) {
  const more = entries.length + skipped.length - SHOWN;
  return (
    <ul className="found" data-user-content="">
      {entries.slice(0, SHOWN).map((one) =>
        isHeading(one) ? (
          <li key={one.id} className="found-heading">
            {one.heading}
          </li>
        ) : (
          <li key={one.id} className={one.double && left ? "is-double" : undefined}>
            <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconSvg(iconFor(one.title, one.url), { size: 21 }) }} />
            <span>
              <strong>{one.title}</strong>
              <small>{!one.double ? shortUrl(one.url) : one.double === "list" ? (left ? t("Twice in the list, left out") : t("Twice in the list")) : left ? t("Already on the page, left out") : t("Already on the page")}</small>
            </span>
          </li>
        ),
      )}
      {skipped.slice(0, Math.max(0, SHOWN - entries.length)).map((one, index) => (
        <li key={`${index} ${one.line}`} className="is-double">
          <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: iconSvg("circle-help", { size: 21 }) }} />
          <span>
            <strong>{one.line}</strong>
            <small>{one.reason}</small>
          </span>
        </li>
      ))}
      {more > 0 ? <li className="found-more">{plural(more, "{count} more line", "{count} more lines")}</li> : null}
    </ul>
  );
}
