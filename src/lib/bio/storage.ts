import { t } from "@/i18n";
import { classicOpen, classicPages, isSample, placeFor, type Taken, type Theirs } from "./classic";
import { uid } from "./defaults";
import { normalizeDoc, usedAssetIds } from "./normalize";
import type { DocMeta, PageDoc } from "./types";

/**
 * Pages are kept in the browser's IndexedDB (documents can hold several megabytes of images,
 * more than localStorage allows). A small `meta` store makes listing pages cheap. When
 * IndexedDB is not available, localStorage is used instead.
 *
 * The classic design runs at the same address and keeps its pages under names without "-new".
 * Nothing here writes there (classic.ts).
 */

const DB_NAME = "linkbio-new";
const DOCS = "docs";
const META = "meta";
/** What has come over from the classic design. It is written together with the page, so nothing comes twice. */
const TAKEN = "classic";
const CURRENT_KEY = "linkbio-new:current";
const LS_PREFIX = "linkbio-new:doc:";
const LS_TAKEN = "linkbio-new:classic";
/** Letters that a page may have in localStorage next to the database. More would leave no room there for anything else. */
const MOST_BESIDE = 2_000_000;

let dbPromise: Promise<IDBDatabase | null> | null = null;
/** The open database, for a page that is closing and cannot wait for anything. */
let opened: IDBDatabase | null = null;

/**
 * The database, or null in a browser that has none for this page. One that is there and does not open is
 * trouble, not an empty shelf: then this fails, and the next access tries it again.
 */
function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  const forget = () => {
    dbPromise = null;
    opened = null;
  };
  dbPromise = new Promise<IDBDatabase | null>((resolve, reject) => {
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB_NAME, 1);
    } catch {
      return resolve(null);
    }
    req.onupgradeneeded = () => {
      for (const store of [DOCS, META, TAKEN]) req.result.createObjectStore(store, { keyPath: "id" });
    };
    req.onsuccess = () => {
      const db = req.result;
      // The browser closes a database when its data is cleared. The next access opens it again.
      db.onclose = forget;
      db.onversionchange = () => {
        db.close();
        forget();
      };
      opened = db;
      void bringOver(db).then(() => resolve(db));
    };
    // Private windows of an older Firefox answer like this. There never was a database.
    req.onerror = () => (req.error?.name === "InvalidStateError" ? resolve(null) : reject(req.error ?? new Error("Storage error")));
    req.onblocked = () => reject(new Error("Storage error"));
  });
  dbPromise.catch(forget);
  return dbPromise;
}

/** Opens the storage before anything has to be written, so that a window can store its page in the moment it closes. */
export const wakeStorage = (): void => void openDb().catch(() => undefined);

/**
 * Pages in localStorage, all or only one: from a window that closed (see `saveNow`), or from a time
 * when there was no database. They move to the others, unless a newer version is there. One that
 * cannot be read stays where it is.
 */
async function bringOver(db: IDBDatabase, only?: string): Promise<void> {
  try {
    for (const key of only ? [LS_PREFIX + only] : Object.keys(localStorage)) {
      const text = key.startsWith(LS_PREFIX) ? localStorage.getItem(key) : null;
      if (!text) continue;
      try {
        const copy = JSON.parse(text) as PageDoc & { bare?: true };
        const tx = db.transaction([DOCS, META], "readwrite");
        const finished = done(tx);
        const stored = (await request(tx.objectStore(META).get(copy.id))) as DocMeta | undefined;
        if (!stored || stored.updatedAt < copy.updatedAt) {
          // One without its pictures finds them in the version before it.
          if (copy.bare) copy.assets = ((await request(tx.objectStore(DOCS).get(copy.id))) as PageDoc | undefined)?.assets ?? {};
          const doc = normalizeDoc(copy);
          tx.objectStore(DOCS).put(doc);
          tx.objectStore(META).put(metaOf(doc));
        }
        await finished;
        localStorage.removeItem(key);
      } catch {
        // It stays, and the others still move.
      }
    }
  } catch {
    // Without localStorage there is nothing to move.
  }
}

function done(tx: IDBTransaction): Promise<void> {
  const end = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Storage error"));
    tx.onabort = () => reject(tx.error ?? new Error("Storage error"));
  });
  // Whoever stops halfway hears of it there, and does not wait for the end.
  end.catch(() => undefined);
  return end;
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Storage error"));
  });
}

/** Letters in the name of a page. */
const NAME_MAX = 80;

/** A name with something added to it. When it gets too long the name gives way, not what sets it apart from the other one. */
export function named(say: (name: string) => string, name: string): string {
  const letters = [...name];
  while (letters.length && say(letters.join("").trimEnd()).length > NAME_MAX) letters.pop();
  return say(letters.join("").trimEnd());
}

export function metaOf(doc: PageDoc): DocMeta {
  return { id: doc.id, name: doc.name, updatedAt: doc.updatedAt, blocks: doc.blocks.length, accent: doc.theme.colors.accent };
}

/** A copy of the document without images that nothing refers to any more. */
export function pruned(doc: PageDoc): PageDoc {
  const used = usedAssetIds(doc);
  const assets: PageDoc["assets"] = {};
  for (const id of used) if (doc.assets[id]) assets[id] = doc.assets[id];
  return { ...doc, assets };
}

function lsList(): DocMeta[] {
  const out: DocMeta[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(LS_PREFIX)) continue;
      try {
        out.push(metaOf(normalizeDoc(JSON.parse(localStorage.getItem(key) ?? "null"))));
      } catch {
        // Skip an entry that cannot be read.
      }
    }
  } catch {
    // localStorage is not available either.
  }
  return out;
}

export async function listDocs(): Promise<DocMeta[]> {
  const db = await openDb();
  let list: DocMeta[];
  if (!db) list = lsList();
  else {
    const tx = db.transaction(META, "readonly");
    list = (await request(tx.objectStore(META).getAll())) as DocMeta[];
  }
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

/** The page as it was stored, or null when there is none with this id. Throws a DocError when it cannot be read. */
export async function loadDoc(id: string): Promise<PageDoc | null> {
  const db = await openDb();
  if (db) await bringOver(db, id);
  const raw: unknown = db ? await request(db.transaction(DOCS, "readonly").objectStore(DOCS).get(id)) : JSON.parse(localStorage.getItem(LS_PREFIX + id) ?? "null");
  return raw ? normalizeDoc(raw) : null;
}

/** The page that was open last, exactly as it is stored: for a builder that stops over something in it. */
export async function storedAsIs(): Promise<{ name: string; text: string } | null> {
  const id = getCurrentId();
  if (!id) return null;
  const db = await openDb();
  const raw = (db ? await request(db.transaction(DOCS, "readonly").objectStore(DOCS).get(id)) : JSON.parse(localStorage.getItem(LS_PREFIX + id) ?? "null")) as PageDoc | null | undefined;
  return raw ? { name: String(raw.name), text: JSON.stringify({ app: "linkbio", ...raw }, null, 2) } : null;
}

/**
 * Stores the page. `seen` is the time stamp of the version this window knows. When another window
 * has stored a different one since, nothing is written and the answer is false. Reading and writing
 * happen in one transaction, so no window can slip in between.
 */
export async function saveDoc(doc: PageDoc, seen: number | null = null): Promise<boolean> {
  const clean = pruned(doc);
  const db = await openDb();
  if (!db) {
    const key = LS_PREFIX + clean.id;
    const stored = seen === null ? null : (JSON.parse(localStorage.getItem(key) ?? "null") as { updatedAt?: number } | null);
    if (stored && stored.updatedAt !== seen) return false;
    localStorage.setItem(key, JSON.stringify(clean));
    return true;
  }
  await bringOver(db, clean.id);
  const tx = db.transaction([DOCS, META], "readwrite");
  const finished = done(tx);
  if (seen !== null) {
    const stored = (await request(tx.objectStore(META).get(clean.id))) as DocMeta | undefined;
    if (stored && stored.updatedAt !== seen) {
      await finished;
      return false;
    }
  }
  tx.objectStore(DOCS).put(clean);
  tx.objectStore(META).put(metaOf(clean));
  await finished;
  return true;
}

/**
 * Stores the page without waiting for anything first, for a window that is about to close. What a database is told in
 * that moment can get lost. localStorage has it at once, so a copy goes there. Whoever opens or stores the page next
 * takes it over. A big page goes without its pictures: the database has them from the write before.
 */
export function saveNow(doc: PageDoc): void {
  const clean = pruned(doc);
  try {
    const text = JSON.stringify(clean);
    localStorage.setItem(LS_PREFIX + clean.id, opened && text.length > MOST_BESIDE ? JSON.stringify({ ...clean, assets: {}, bare: true }) : text);
  } catch {
    // No room there. The database is still asked.
  }
  try {
    if (!opened) return;
    const tx = opened.transaction([DOCS, META], "readwrite");
    tx.objectStore(DOCS).put(clean);
    tx.objectStore(META).put(metaOf(clean));
    // Without this the browser waits for the window before it stores anything, and one that closes never answers.
    tx.commit?.();
  } catch {
    // Nobody is left to tell. The last regular write is still there.
  }
}

export async function deleteDoc(id: string): Promise<void> {
  const db = await openDb();
  try {
    localStorage.removeItem(LS_PREFIX + id);
  } catch {
    // Without localStorage there is no copy either.
  }
  if (!db) return;
  const tx = db.transaction([DOCS, META], "readwrite");
  tx.objectStore(DOCS).delete(id);
  tx.objectStore(META).delete(id);
  await done(tx);
}

/** Removes every page of this design. */
export async function deleteAll(): Promise<void> {
  const db = await openDb();
  if (db) {
    const tx = db.transaction([DOCS, META, TAKEN], "readwrite");
    for (const store of [DOCS, META, TAKEN]) tx.objectStore(store).clear();
    await done(tx);
  }
  for (const key of Object.keys(localStorage)) if (key.startsWith(LS_PREFIX) || key === CURRENT_KEY || key === LS_TAKEN) localStorage.removeItem(key);
}

/** What the classic design has saved since the last visit here. */
export interface Arrivals {
  /** The pages that have come over just now, as they are kept here. */
  came: DocMeta[];
  /** How many could not be stored here. They come again on the next visit. */
  failed: number;
  /** The page that is open over there: its id here, or the page itself when there is no room for it. */
  open: string | PageDoc | null;
}

/** Takes over what is new or changed in the classic design. Over there everything stays as it is. */
export async function takeClassic(): Promise<Arrivals> {
  const pages = await classicPages();
  const last = classicOpen();
  const all: Arrivals = { came: [], failed: 0, open: null };
  if (!pages.length) return all;
  const db = await openDb();
  const before = new Map((await takenBefore(db)).map((one) => [one.id, one]));
  for (const one of pages) {
    let mine = before.get(one.id)?.mine ?? "";
    let doc: PageDoc | null = null;
    if (before.get(one.id)?.at !== one.at)
      try {
        const raw = await one.read();
        try {
          if (raw && !isSample(raw)) doc = normalizeDoc(raw);
        } catch {
          // It is no page. The next look at it would find the same.
        }
        const kept = db ? await takeInto(db, one, doc) : takeBeside(one, doc);
        mine = kept?.id ?? mine;
        if (kept) all.came.push(kept);
      } catch {
        all.failed++;
        if (one.id === last) all.open = doc;
      }
    if (one.id === last && mine) all.open = mine;
  }
  return all;
}

const takenBefore = async (db: IDBDatabase | null): Promise<Taken[]> =>
  db ? ((await request(db.transaction(TAKEN, "readonly").objectStore(TAKEN).getAll())) as Taken[]) : (JSON.parse(localStorage.getItem(LS_TAKEN) ?? "[]") as Taken[]);

/** The page under the id it gets here. One that stands beside its older self says where it is from. */
function settled(doc: PageDoc, before: Taken | undefined, here: (id: string) => number | undefined): PageDoc {
  const place = placeFor(doc.id, before, here);
  if (place !== "new" && !place.beside) return { ...doc, id: place.id };
  return { ...doc, id: place === "new" ? uid("p") : place.id, name: named((name) => t("{name} (classic design)", { name }), doc.name) };
}

/** Stores one page of the classic design, and which version of it this was. Without a page only the second. */
async function takeInto(db: IDBDatabase, one: Theirs, doc: PageDoc | null): Promise<DocMeta | null> {
  const tx = db.transaction([DOCS, META, TAKEN], "readwrite");
  const finished = done(tx);
  const [docs, metas, taken] = [DOCS, META, TAKEN].map((store) => tx.objectStore(store));
  const before = (await request(taken.get(one.id))) as Taken | undefined;
  let kept: DocMeta | null = null;
  // Another window may have been faster.
  if (before?.at !== one.at) {
    if (doc) {
      const here = new Map(((await request(metas.getAll())) as DocMeta[]).map(({ id, updatedAt }) => [id, updatedAt]));
      const page = settled(doc, before, (id) => here.get(id));
      kept = metaOf(page);
      docs.put(page);
      metas.put(kept);
    }
    taken.put({ id: one.id, at: one.at, mine: kept?.id ?? before?.mine ?? "" } satisfies Taken);
  }
  await finished;
  return kept;
}

/** The same without a database. */
function takeBeside(one: Theirs, doc: PageDoc | null): DocMeta | null {
  const all = JSON.parse(localStorage.getItem(LS_TAKEN) ?? "[]") as Taken[];
  const before = all.find(({ id }) => id === one.id);
  const page = doc && settled(doc, before, (id) => lsList().find((here) => here.id === id)?.updatedAt);
  if (page) localStorage.setItem(LS_PREFIX + page.id, JSON.stringify(page));
  localStorage.setItem(LS_TAKEN, JSON.stringify([...all.filter(({ id }) => id !== one.id), { id: one.id, at: one.at, mine: page?.id ?? before?.mine ?? "" }]));
  return page && metaOf(page);
}

export function getCurrentId(): string | null {
  try {
    return localStorage.getItem(CURRENT_KEY);
  } catch {
    return null;
  }
}

export function setCurrentId(id: string): void {
  try {
    localStorage.setItem(CURRENT_KEY, id);
  } catch {
    // Not being able to remember the last page is harmless.
  }
}
