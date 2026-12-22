"use client";
import { FileUp } from "lucide-react";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { Found } from "@/components/page/found";
import { plural, t } from "@/i18n";
import { toast } from "@/kit";
import { blockRoom } from "@/lib/bio/edit";
import { type FoundHeading, type FoundLink, isHeading, linkBlocks, readLinks } from "@/lib/bio/links";
import type { PageDoc } from "@/lib/bio/types";
import { Switch } from "./fields";
import { readList } from "./files";
import { Window } from "./window";

export type LinksReady = (entries: (FoundLink | FoundHeading)[], options: { row: boolean; icons: boolean }) => void;

/** Links from a note, a table or the bookmarks of a browser. What comes of them is shown before anything happens. */
export function LinksWindow({ doc, text, onText, onAdd, onClose }: { doc: PageDoc; text: string; onText: (text: string) => void; onAdd: LinksReady; onClose: () => void }) {
  const [row, setRow] = useState(true);
  const [icons, setIcons] = useState(true);
  const [left, setLeft] = useState(true);
  const file = useRef<HTMLInputElement>(null);
  const late = useDeferredValue(text);
  const list = useMemo(() => readLinks(late, doc), [late, doc]);
  const chosen = list.entries.filter((one) => isHeading(one) || !left || !one.double);
  const links = chosen.filter((one) => !isHeading(one)).length;
  const doubles = list.entries.some((one) => !isHeading(one) && one.double);
  const known = !links && list.entries.some((one) => !isHeading(one));
  const room = blockRoom(doc);
  const fits = !links || linkBlocks(chosen, { row, icons }).length <= room;
  const open = async (picked: File) => {
    try {
      const more = await readList(picked);
      onText(text.trim() ? `${text.trimEnd()}\n${more}` : more);
    } catch (error) {
      toast.error(t(error instanceof Error ? error.message : "This file could not be read."));
    }
  };
  return (
    <Window title={t("Links from a list")} onClose={onClose} className="window-links">
      <div className="links-in">
        <div className="links-text">
          <label className="field">
            <span>Your list</span>
            <textarea className="input" rows={11} value={text} spellCheck={false} translate="no" dir="auto" placeholder={`${t("My website")}: https://example.com\nhttps://example.com/blog`} onChange={(event) => onText(event.target.value)} />
          </label>
          <p className="note">Paste addresses the way you have them: one per line, with or without names, from a spreadsheet, a note or a web page.</p>
          <button type="button" className="btn btn-line" onClick={() => file.current?.click()}>
            <FileUp size={20} aria-hidden="true" />
            Open a file
          </button>
          <input
            ref={file}
            type="file"
            hidden
            accept=".csv,.tsv,.txt,.md,.html,.htm,text/csv,text/plain,text/html,text/markdown"
            onChange={(event) => {
              const [picked] = event.currentTarget.files ?? [];
              event.currentTarget.value = "";
              if (picked) void open(picked);
            }}
          />
          <p className="note">CSV, text, Markdown, or the bookmarks of a browser saved as HTML.</p>
        </div>
        <div className="links-found">
          <p className="legend" role="status">
            {links ? plural(links, "{count} link for your page", "{count} links for your page") : known ? t("All of these links are on the page already") : text.trim() ? t("No links found yet") : t("What is found appears here.")}
          </p>
          <Found list={list} left={left} />
        </div>
      </div>
      <div className="window-foot">
        <div className="links-options">
          <Switch label="Profiles as a row of icons" checked={row} onChange={setRow} />
          <Switch label="An icon on every button" checked={icons} onChange={setIcons} />
          {doubles ? <Switch label="Leave out what is there twice" checked={left} onChange={setLeft} /> : null}
        </div>
        <button type="button" className="btn btn-main" disabled={!links || !fits} onClick={() => onAdd(chosen, { row, icons })}>
          {known ? t("Nothing new to add") : !links ? t("Paste a link to begin") : fits ? plural(links, "Put {count} link on the page", "Put {count} links on the page") : plural(room, "The page has room for {count} more block", "The page has room for {count} more blocks")}
        </button>
      </div>
    </Window>
  );
}
