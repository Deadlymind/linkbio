"use client";
import { Copy, Download, FileUp, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { renderMini } from "@/components/page/frame";
import { Mini } from "@/components/page/mini";
import { useAddresses } from "@/components/page/urls";
import { locale, t } from "@/i18n";
import { toast } from "@/kit";
import { createDoc, uid } from "@/lib/bio/defaults";
import { EXAMPLES } from "@/lib/bio/examples";
import { DocError } from "@/lib/bio/normalize";
import { deleteDoc, listDocs, loadDoc, named, saveDoc } from "@/lib/bio/storage";
import type { DocMeta, PageDoc } from "@/lib/bio/types";
import { useOnce } from "@/lib/hooks";
import { readBackup, saveBackup } from "./files";
import { type Desk, own } from "./store";
import { Window } from "./window";

/** Runs once the element has come into view. Real copies of pages are only made for those that can be seen. */
function useSeen<T extends Element>(): [(element: T | null) => void, boolean] {
  const [seen, setSeen] = useState(false);
  const watcher = useRef<IntersectionObserver | null>(null);
  const ref = useCallback((element: T | null) => {
    watcher.current?.disconnect();
    if (!element) return;
    watcher.current = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      setSeen(true);
      watcher.current?.disconnect();
    });
    watcher.current.observe(element);
  }, []);
  return [ref, seen];
}

const WIDTH = 132;
const HEIGHT = 212;

function Small({ load, version }: { load: () => Promise<PageDoc | null> | PageDoc; version: number }) {
  const [ref, seen] = useSeen<HTMLSpanElement>();
  const [doc, setDoc] = useState<PageDoc | null>(null);
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  });
  const addresses = useAddresses();
  useEffect(() => {
    if (!seen) return;
    let active = true;
    Promise.resolve(latest.current()).then(
      (found) => {
        if (active) setDoc(found);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [seen, version]);
  const page = useMemo(() => {
    try {
      return doc && renderMini(doc, addresses.of);
    } catch {
      // One page that cannot be drawn must not take the window with it. Its name and its backup are still there.
      return null;
    }
  }, [doc, addresses]);
  return (
    <span ref={ref} className="small-phone">
      {page ? <Mini page={page} width={WIDTH} height={HEIGHT} /> : null}
    </span>
  );
}

const when = (at: number): string => new Intl.DateTimeFormat(locale(), { dateStyle: "medium", timeStyle: "short" }).format(at);

export function PagesWindow({ desk, onClose }: { desk: Desk; onClose: () => void }) {
  const { doc, keeping, open, flush, set } = desk;
  const [pages, setPages] = useState<DocMeta[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { busy, once } = useOnce((error) => toast.error(t(error instanceof DocError ? error.message : "This page could not be opened.")));
  const file = useRef<HTMLInputElement>(null);

  const refresh = useCallback(
    () =>
      listDocs().then(
        (list) => {
          setPages(list);
          setFailed(false);
        },
        () => {
          setPages([]);
          setFailed(true);
        },
      ),
    [],
  );
  useEffect(() => {
    void flush().then(refresh);
  }, [flush, refresh]);

  /** Says what went wrong in the words of what was tried. */
  const or = async (trouble: string, work: () => Promise<unknown>) => {
    try {
      await work();
    } catch (error) {
      throw error instanceof DocError ? error : new DocError(trouble);
    }
  };
  const read = async (id: string): Promise<PageDoc> => {
    const found = id === doc.id ? doc : await loadDoc(id);
    if (!found) throw new DocError("This page could not be opened.");
    return found;
  };
  const go = (id: string) =>
    once(async () => {
      if (id === doc.id || (await open(await read(id), false))) onClose();
    });
  const begin = (next: PageDoc) =>
    once(async () => {
      if (await open(next, true)) onClose();
    });
  const copy = (id: string) =>
    once(() =>
      or("This page could not be copied.", async () => {
        const now = Date.now();
        const found = await read(id);
        const name = named((of) => t("{name} (copy)", { name: of }), found.name);
        await saveDoc({ ...found, id: uid("p"), name, createdAt: now, updatedAt: now });
        await refresh();
        toast(t('Copied as "{name}".', { name }));
      }),
    );
  const remove = (id: string) =>
    once(async () => {
      const gone = await read(id);
      if (id === doc.id) {
        // The open page goes too. The newest of the others takes its place, or an example.
        const other = pages?.find((page) => page.id !== id);
        const next = other ? await loadDoc(other.id) : null;
        await open(next ?? own(EXAMPLES[0].build()), !next, true);
      }
      await deleteDoc(id);
      await refresh();
      toast(t('Deleted "{name}".', { name: gone.name }), {
        action: {
          label: t("Undo"),
          onClick: () => {
            void saveDoc(gone)
              .then(refresh)
              .catch(() => toast.error(t("This page could not be brought back.")));
          },
        },
      });
    });
  const bring = async (picked: File) => {
    try {
      const found = await readBackup(picked);
      await saveDoc(found);
      if (!(await open(found, false))) return;
      toast.success(t('Imported "{name}".', { name: found.name }));
      onClose();
    } catch (error) {
      toast.error(t(error instanceof DocError ? error.message : "This file could not be imported."));
    }
  };

  const kept = pages?.some((page) => page.id === doc.id);
  return (
    <Window title={t("Your pages")} onClose={onClose} className="window-pages">
      <div className="pages-top">
        <p className="note">Pages are kept in this browser only. Download a backup to move one to another device.</p>
        <div className="pages-do">
          <button type="button" className="btn btn-line" onClick={() => file.current?.click()}>
            <FileUp size={20} aria-hidden="true" />
            Open a backup
          </button>
          <button type="button" className="btn btn-line" onClick={() => saveBackup(doc)}>
            <Download size={20} aria-hidden="true" />
            Download a backup
          </button>
        </div>
        <input
          ref={file}
          type="file"
          hidden
          accept=".json,application/json"
          onChange={(event) => {
            const [picked] = event.currentTarget.files ?? [];
            event.currentTarget.value = "";
            if (picked) void bring(picked);
          }}
        />
      </div>
      {failed ? <p className="note note-bad">{"Saved pages could not be read from this browser's storage."}</p> : null}
      {pages === null ? (
        <p className="note">Loading…</p>
      ) : (
        <ul className="shelf" aria-busy={busy}>
          {!kept && keeping !== "opening" ? (
            <li>
              <button type="button" className="shelf-page" aria-current="true" onClick={onClose}>
                <Small load={() => doc} version={0} />
                <strong data-user-content="" translate="no">
                  {doc.name}
                </strong>
                <small>Open now, saved from your first change on</small>
              </button>
            </li>
          ) : null}
          {pages.map((page) => (
            <li key={page.id}>
              <button type="button" className="shelf-page" aria-current={page.id === doc.id ? "true" : undefined} onClick={() => void go(page.id)}>
                <Small load={() => (page.id === doc.id ? doc : loadDoc(page.id))} version={page.updatedAt} />
                <strong data-user-content="" translate="no" dir="auto">
                  {page.name}
                </strong>
                <small>{page.id === doc.id ? t("Open now") : t("Last edited {when}", { when: when(page.updatedAt) })}</small>
              </button>
              <div className="shelf-tools">
                <button type="button" className="icon-button" onClick={() => void copy(page.id)} aria-label={t("Duplicate {name}", { name: page.name })} title={t("Duplicate")}>
                  <Copy size={19} aria-hidden="true" />
                </button>
                <button type="button" className="icon-button" onClick={() => void read(page.id).then(saveBackup, () => toast.error(t("This page could not be opened.")))} aria-label={t("Download a backup of {name}", { name: page.name })} title={t("Download a backup")}>
                  <Download size={19} aria-hidden="true" />
                </button>
                <button type="button" className="icon-button" onClick={() => void remove(page.id)} aria-label={t("Delete {name}", { name: page.name })} title={t("Delete")}>
                  <Trash2 size={19} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <label className="field pages-name">
        <span>Name of the open page</span>
        <input className="input" value={doc.name} maxLength={80} dir="auto" onChange={(event) => set((now) => ({ ...now, name: event.target.value }), "page name")} />
      </label>
      <h3>Start a new page</h3>
      <ul className="shelf">
        <li>
          <button type="button" className="shelf-page" onClick={() => void begin(createDoc())}>
            <Small load={createDoc} version={0} />
            <strong>Blank page</strong>
            <small>Two links and a row of icons</small>
          </button>
        </li>
        {EXAMPLES.map(({ id, name, kind, build }) => (
          <li key={id}>
            <button type="button" className="shelf-page" onClick={() => void begin(own(build()))}>
              <Small load={build} version={0} />
              <strong>{name}</strong>
              <small>{kind}</small>
            </button>
          </li>
        ))}
      </ul>
      <p className="note">The examples are fictional: made-up names, placeholder links and artwork drawn for LinkBio.</p>
    </Window>
  );
}
