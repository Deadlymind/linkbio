"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { Found } from "@/components/page/found";
import { blockRoom } from "@/lib/bio/edit";
import { type FoundHeading, type FoundLink, isHeading, linkBlocks, readLinks } from "@/lib/bio/links";
import type { PageDoc } from "@/lib/bio/types";
import { plural, t } from "@/i18n";
import { useLocale } from "@/use-locale";

/** A list as people really keep it: notes, Markdown, a table row, the same address twice. */
const sample = () =>
  [
    `${t("Sunday market, stall 7")}: https://example.com/market`,
    `- [${t("Jam recipes")}](https://example.com/jam)`,
    "https://www.tiktok.com/@example",
    `${t("Write to the kitchen")}, jam@example.com`,
    `${t("Podcast, episode 12")}; https://example.com/podcast/12`,
    "https://example.com/market?utm_source=old-newsletter",
    t("ask Mo about the van"),
  ].join("\n");

/** Profiles become one row of icons, and every button gets its sign. The workspace lets people choose. */
const OPTIONS = { row: true, icons: true };

/** Reads a pasted list with the same reader as the workspace, and shows what would come of it. */
export function Paste({ doc, onAdd }: { doc: PageDoc; onAdd: (entries: (FoundLink | FoundHeading)[], options: typeof OPTIONS) => void }) {
  useLocale();
  const [own, setOwn] = useState<string | null>(null);
  const text = own ?? sample();
  const late = useDeferredValue(text);
  const list = useMemo(() => readLinks(late, doc), [late, doc]);
  const fresh = list.entries.filter((one) => isHeading(one) || !one.double);
  const links = fresh.filter((one) => !isHeading(one)).length;
  const known = !links && list.entries.some((one) => !isHeading(one));
  const room = blockRoom(doc);
  const fits = !links || linkBlocks(fresh, OPTIONS).length <= room;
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
          {links ? plural(links, "{count} button for your page", "{count} buttons for your page") : known ? t("All of these links are on the page already") : t("No links found yet")}
        </p>
        <Found list={list} left />
        <button type="button" className="btn btn-plum" onClick={() => onAdd(fresh, OPTIONS)} disabled={!links || !fits}>
          {known ? t("Nothing new to add") : !links ? t("Paste a link to begin") : fits ? plural(links, "Put {count} link on the page", "Put {count} links on the page") : plural(room, "The page has room for {count} more block", "The page has room for {count} more blocks")}
        </button>
      </div>
    </section>
  );
}
