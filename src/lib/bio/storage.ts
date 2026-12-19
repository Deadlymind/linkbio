import { normalizeDoc, usedAssetIds } from "./normalize";
import type { DocMeta, PageDoc } from "./types";

/**
 * Pages are kept in the browser's IndexedDB (documents can hold several megabytes of images,
 * more than localStorage allows). A small `meta` store makes listing pages cheap. When
 * IndexedDB is not available, localStorage is used instead.
 */

const DB_NAME = "linkbio";
const DOCS = "docs";
const META = "meta";
const CURRENT_KEY = "linkbio:current";
const LS_PREFIX = "linkbio:doc:";

let dbPromise: Promise<IDBDatabase | null> | null = null;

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
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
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

export async function loadDoc(id: string): Promise<PageDoc | null> {
  const db = await openDb();
  let raw: unknown;
  if (!db) {
    try {
      raw = JSON.parse(localStorage.getItem(LS_PREFIX + id) ?? "null");
    } catch {
      raw = null;
    }
  } else {
    raw = await request(db.transaction(DOCS, "readonly").objectStore(DOCS).get(id));
  }
  if (!raw) return null;
  try {
    return normalizeDoc(raw);
  } catch {
    return null;
  }
}

export async function saveDoc(doc: PageDoc): Promise<void> {
  const clean = pruned(doc);
  const db = await openDb();
  if (!db) {
    localStorage.setItem(LS_PREFIX + clean.id, JSON.stringify(clean));
    return;
  }
  const tx = db.transaction([DOCS, META], "readwrite");
  tx.objectStore(DOCS).put(clean);
  tx.objectStore(META).put(metaOf(clean));
  await done(tx);
}

export async function deleteDoc(id: string): Promise<void> {
  const db = await openDb();
  if (!db) {
    localStorage.removeItem(LS_PREFIX + id);
    return;
  }
  const tx = db.transaction([DOCS, META], "readwrite");
  tx.objectStore(DOCS).delete(id);
  tx.objectStore(META).delete(id);
  await done(tx);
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
