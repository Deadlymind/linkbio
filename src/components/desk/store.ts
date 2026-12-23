"use client";
/** The page that is open in the workspace: its history, and how it is kept in this browser. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { plural, t } from "@/i18n";
import { type History, toast, useHistory } from "@/kit";
import { createDoc, uid } from "@/lib/bio/defaults";
import { getExample } from "@/lib/bio/examples";
import { refreshStarter } from "@/lib/bio/starter";
import { type Arrivals, getCurrentId, listDocs, loadDoc, named, saveDoc, saveNow, setCurrentId, takeClassic, wakeStorage } from "@/lib/bio/storage";
import type { PageDoc } from "@/lib/bio/types";
import { useLocale } from "@/use-locale";

export type Keeping =
  | "opening"
  /** An example or a new page that nobody has changed. It is kept from the first change on. */
  | "untouched"
  | "saving"
  | "saved"
  | "refused";

export interface Desk extends Omit<History<PageDoc>, "value" | "reset"> {
  doc: PageDoc;
  keeping: Keeping;
  /** Opens another page. What was changed on this one is stored first. If that fails it stays open, unless it is to go `anyway`. Says whether the other one is open. */
  open: (next: PageDoc, untouched: boolean, anyway?: boolean) => Promise<boolean>;
  /** Stores what is not stored yet, and says whether it worked. */
  flush: () => Promise<boolean>;
}

/** The version this window knows, and whether another window has stored a newer one since. */
type Session = { seen: number | null; elsewhere: boolean };

const sample = (): PageDoc => (getExample("illustrator") as NonNullable<ReturnType<typeof getExample>>).build();

/** A page that begins here: with a name of its own and today's date. */
export function own(doc: PageDoc): PageDoc {
  const now = Date.now();
  return { ...doc, id: uid("p"), createdAt: now, updatedAt: now };
}

const inThisWindow = (name: string): string => named((of) => t("{name} (this window)", { name: of }), name);

type Start = { doc: PageDoc; untouched: boolean; lost?: boolean };

/**
 * The page this visit begins with: the one in the address, the last one, the newest one, or an example.
 * Somebody who has no page here yet goes on with the one that is open in the classic design.
 */
async function first(news: Promise<Arrivals>): Promise<Start> {
  const asked = new URLSearchParams(location.search);
  const example = getExample(asked.get("example") ?? "");
  if (example) return { doc: own(example.build()), untouched: true };
  if (asked.has("new")) return { doc: createDoc(), untouched: true };
  let lost = false;
  const read = async (id: string) => {
    try {
      return await loadDoc(id);
    } catch {
      lost = true;
      return null;
    }
  };
  // The page that was open last may have a newer version there.
  const theirs = (await news).open;
  const last = getCurrentId() ?? (typeof theirs === "string" ? theirs : null);
  let doc = last ? await read(last) : null;
  if (!doc) for (const { id } of await listDocs()) if (id !== last && (doc = await read(id))) break;
  if (doc) return { doc, untouched: false, lost };
  return { doc: theirs && typeof theirs === "object" ? theirs : own(sample()), untouched: true, lost };
}

export function useDesk(): Desk {
  const lang = useLocale();
  const { value, set, amend, undo, redo, canUndo, canRedo, reset } = useHistory<PageDoc>(sample);
  const [opened, setOpened] = useState(false);
  /** The version in the storage. Pages are never changed in place, so another object is another version. */
  const [stored, setStored] = useState<PageDoc | null>(null);
  const [untouched, setUntouched] = useState(true);
  const [refused, setRefused] = useState(false);
  /** What the page goes by. Kept apart from the history: a step back must not bring back the id of a page that another window has. */
  const [id, setId] = useState("");
  const doc = useMemo(() => (!id || value.id === id ? value : { ...value, id }), [value, id]);
  const dirty = opened && doc !== stored && (!untouched || canUndo || canRedo);

  const session = useRef<Session>({ seen: null, elsewhere: false });
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const line = useRef<BroadcastChannel | null>(null);
  const since = useRef(0);
  const latest = useRef({ doc, dirty });
  useEffect(() => {
    latest.current = { doc, dirty };
  });

  const put = useCallback(
    (next: PageDoc, fresh: boolean) => {
      session.current = { seen: fresh ? null : next.updatedAt, elsewhere: false };
      reset(next);
      setId(next.id);
      setStored(fresh ? null : next);
      setUntouched(fresh);
      setRefused(false);
      setOpened(true);
      if (!fresh) setCurrentId(next.id);
    },
    [reset],
  );

  const write = useCallback(
    (next: PageDoc): Promise<boolean> => {
      const mine = session.current;
      const work = async (): Promise<boolean> => {
        since.current = 0;
        const at = Math.max(Date.now(), (mine.seen ?? 0) + 1);
        try {
          let page = next;
          if (!(await saveDoc({ ...next, updatedAt: at }, mine.seen))) {
            // Another window has stored its own version since. Both stay: this one goes on as a page of its own.
            page = { ...next, id: uid("p"), name: inThisWindow(next.name), createdAt: at };
            await saveDoc({ ...page, updatedAt: at });
          }
          mine.seen = at;
          mine.elsewhere = false;
          line.current?.postMessage({ id: page.id, at });
          if (session.current !== mine) return true;
          setCurrentId(page.id);
          setUntouched(false);
          setRefused(false);
          if (page === next) setStored(next);
          else {
            setId(page.id);
            amend((now) => ({ ...now, id: page.id, name: page.name }));
            toast(t("Another window changed this page at the same time."), { description: t("Nothing is lost. What you see here goes on as “{name}”.", { name: page.name }), duration: 15_000 });
          }
          return true;
        } catch {
          if (session.current === mine) setRefused(true);
          return false;
        }
      };
      const stored = queue.current.then(work);
      queue.current = stored;
      return stored;
    },
    [amend],
  );

  const flush = useCallback(async () => {
    if (latest.current.dirty) return write(latest.current.doc);
    await queue.current;
    return true;
  }, [write]);

  const open = useCallback(
    async (next: PageDoc, fresh: boolean, anyway = false) => {
      if (!(await flush()) && !anyway) {
        toast.error(t("“{name}” could not be saved in this browser, so it stays open.", { name: latest.current.doc.name }), {
          description: t("Download a backup of it first. Opening another page now would lose its latest changes."),
          action: { label: t("Open anyway"), onClick: () => put(next, fresh) },
          duration: 20_000,
        });
        return false;
      }
      put(next, fresh);
      return true;
    },
    [flush, put],
  );

  /** What came over from the classic design is said, apart from the page that is open now. */
  const tell = useCallback(
    ({ came, failed }: Arrivals, shown: string) => {
      const others = came.filter(({ id }) => id !== shown);
      const [{ id = "", name = "" } = {}] = others;
      if (others.length === 1)
        toast(t("“{name}” came over from the classic design.", { name }), {
          action: {
            label: t("Open it"),
            onClick: () =>
              void loadDoc(id)
                .then((page) => page && open(page, false))
                .catch(() => toast.error(t("This page could not be opened."))),
          },
          duration: 15_000,
        });
      else if (others.length) toast(plural(others.length, "{count} page came over from the classic design.", "{count} pages came over from the classic design."), { description: t("You find them under Pages."), duration: 15_000 });
      if (failed) toast.error(t("Not every page from the classic design could be taken over."), { description: t("They are still there, and nothing is lost. This browser may have no room for a second copy."), duration: 15_000 });
    },
    [open],
  );

  useEffect(() => {
    let active = true;
    /** The first try finds nothing open. Later ones must not lose what somebody has begun in the meantime. */
    const start = async (again: boolean) => {
      const news = takeClassic();
      const none: Arrivals = { came: [], failed: 0, open: null };
      const arrivals = news.catch(() => none);
      try {
        const found = await first(arrivals);
        if (!active) return;
        if (again) await open(found.doc, found.untouched);
        else put(found.doc, found.untouched);
        if (found.lost) toast.error(t("A stored page could not be read."), { description: t("It stays where it is. A backup file of it would still open under Pages.") });
        const came = await arrivals;
        for (const { id, updatedAt } of came.came) line.current?.postMessage({ id, at: updatedAt });
        if (active) tell(came, found.doc.id);
      } catch {
        if (!active) return;
        if (!again) put(own(sample()), true);
        toast.error(t("This browser does not open its storage right now."), {
          description: t("Your saved pages are still in there. What you change now cannot be saved, so download a backup before you leave."),
          action: { label: t("Try again"), onClick: () => void start(true) },
          duration: Infinity,
        });
      }
    };
    wakeStorage();
    void start(false);
    return () => {
      active = false;
    };
  }, [put, open, tell]);

  // The texts that came with an example follow the language of the app until somebody changes them.
  useEffect(() => amend(refreshStarter), [lang, amend, opened]);

  // With the first change it is a page of its own. A reload has to find that one, not a new copy of the example.
  useEffect(() => {
    if (!dirty) return;
    const address = new URL(location.href);
    if (!address.searchParams.has("example") && !address.searchParams.has("new")) return;
    address.searchParams.delete("example");
    address.searchParams.delete("new");
    history.replaceState(history.state, "", address);
  }, [dirty]);

  // A change is stored after a short pause, and while somebody keeps typing at least every second and a half.
  useEffect(() => {
    if (!dirty) return;
    const now = Date.now();
    since.current ||= now;
    const timer = setTimeout(() => void write(doc), Math.max(0, Math.min(300, since.current + 1500 - now)));
    return () => clearTimeout(timer);
  }, [dirty, doc, write]);

  // A window that closes, reloads or goes to another page stores what is still waiting.
  useEffect(() => {
    const leave = () => {
      if (!latest.current.dirty) return;
      const mine = session.current;
      const at = Math.max(Date.now(), (mine.seen ?? 0) + 1);
      const { doc: last } = latest.current;
      const page = mine.elsewhere ? { ...last, id: uid("p"), name: inThisWindow(last.name) } : last;
      setCurrentId(page.id);
      saveNow({ ...page, updatedAt: at });
      if (page === last) mine.seen = at;
      line.current?.postMessage({ id: page.id, at });
    };
    const hide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
      leave();
    };
  }, [flush]);

  // Two windows with the same page: the one that rests shows what the other one has changed.
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("linkbio-new");
    line.current = channel;
    channel.onmessage = ({ data }: MessageEvent<{ id?: string } | null>) => {
      if (!data?.id || data.id !== latest.current.doc.id) return;
      const mine = session.current;
      if (latest.current.dirty) {
        mine.elsewhere = true;
        return;
      }
      loadDoc(data.id).then(
        (found) => {
          if (!found || session.current !== mine || latest.current.dirty) return;
          mine.seen = found.updatedAt;
          set(found);
          setStored(found);
          setUntouched(false);
          toast(t("Another window changed this page. You see the new version."), { id: "elsewhere" });
        },
        () => undefined,
      );
    };
    return () => {
      channel.close();
      line.current = null;
    };
  }, [set]);

  // Only when nothing can be stored: then closing the window would lose the work.
  useEffect(() => {
    if (!refused || !dirty) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [refused, dirty]);

  const keeping: Keeping = !opened ? "opening" : refused ? "refused" : dirty ? "saving" : untouched ? "untouched" : "saved";
  return { doc, keeping, set, amend, undo, redo, canUndo, canRedo, open, flush };
}
