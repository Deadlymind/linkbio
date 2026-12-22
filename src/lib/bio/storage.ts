import { normalizeDoc, usedAssetIds } from "./normalize";
import type { DocMeta, PageDoc } from "./types";

/**
 * Pages are kept in the browser's IndexedDB (documents can hold several megabytes of images,
 * more than localStorage allows). A small `meta` store makes listing pages cheap. When
 * IndexedDB is not available, localStorage is used instead.
 *
 * The names of the database and the keys are the ones of the first version: pages from then are
 * still there.
 */

const DB_NAME = "linkbio";
const DOCS = "docs";
const META = "meta";
const CURRENT_KEY = "linkbio:current";
const LS_PREFIX = "linkbio:doc:";
/** Letters that a page may have in localStorage next to the database. More would leave no room there for anything else. */
const MOST_BESIDE = 2_000_000;

let dbPromise: Promise<IDBDatabase | null> | null = null;
/** The open database, for a page that is closing and cannot wait for anything. */
let opened: IDBDatabase | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DOCS)) db.createObjectStore(DOCS, { keyPath: "id" });
        if (!db.objectStoreNames.contains(META)) db.createObjectStore(META, { keyPath: "id" });
      };
      req.onsuccess = () => {
        const db = req.result;
        const forget = () => {
          dbPromise = null;
          opened = null;
        };
        // The browser closes a database when its data is cleared. The next access opens it again.
        db.onclose = forget;
        db.onversionchange = () => {
          db.close();
          forget();
        };
        opened = db;
        void bringOver(db).then(() => resolve(db));
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

/** Opens the storage before anything has to be written, so that a window can store its page in the moment it closes. */
export const wakeStorage = (): void => void openDb();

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
        const doc = normalizeDoc(JSON.parse(text));
        const tx = db.transaction([DOCS, META], "readwrite");
        const finished = done(tx);
        const stored = (await request(tx.objectStore(META).get(doc.id))) as DocMeta | undefined;
        if (!stored || stored.updatedAt < doc.updatedAt) {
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
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Storage error"));
    tx.onabort = () => reject(tx.error ?? new Error("Storage error"));
  });
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Storage error"));
  });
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
 * takes it over.
 */
export function saveNow(doc: PageDoc): void {
  const clean = pruned(doc);
  try {
    const text = JSON.stringify(clean);
    if (!opened || text.length <= MOST_BESIDE) localStorage.setItem(LS_PREFIX + clean.id, text);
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

/** Removes every page. */
export async function deleteAll(): Promise<void> {
  const db = await openDb();
  if (db) {
    const tx = db.transaction([DOCS, META], "readwrite");
    tx.objectStore(DOCS).clear();
    tx.objectStore(META).clear();
    await done(tx);
  }
  for (const key of Object.keys(localStorage)) if (key.startsWith(LS_PREFIX) || key === CURRENT_KEY) localStorage.removeItem(key);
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
