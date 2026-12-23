import { t } from "@/i18n";

/**
 * What the classic design has saved in this browser. It belongs to that design: here it is only read,
 * and only the button that deletes everything (privacy page) clears it. On the evening of 22 December 2026
 * this design was online alone and kept its own pages in the same place, so some of them are of version 2.
 */

const DB_NAME = "linkbio";
const DOCS = "docs";
const META = "meta";
const CURRENT_KEY = "linkbio:current";
const LS_PREFIX = "linkbio:doc:";

/** One version of a page over there. */
export interface Theirs {
  id: string;
  /** Its time stamp. Every change over there gives the page another one, and so does every step back. */
  at: number;
  read: () => Promise<unknown>;
}

/** Which version of a page has come over last, and the page it became here: none ("") when there was nothing to take. */
export interface Taken {
  id: string;
  at: number;
  mine: string;
}

/** Opens their database, or gives null when there is none. Asking must not leave an empty one behind. */
function openTheirs(): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    const opening = indexedDB.open(DB_NAME);
    let missing = false;
    opening.onupgradeneeded = () => {
      missing = true;
      opening.transaction?.abort();
    };
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = (event) => {
      event.preventDefault();
      if (missing) resolve(null);
      else reject(opening.error ?? new Error("Storage error"));
    };
    opening.onblocked = () => reject(new Error("Storage error"));
  });
}

/** Asks their database for something, and lets go of it again. */
async function ask<T>(store: string, what: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await openTheirs();
  if (!db) return null;
  try {
    if (!db.objectStoreNames.contains(store)) return null;
    const request = what(db.transaction(store, "readonly").objectStore(store));
    return await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Storage error"));
    });
  } finally {
    db.close();
  }
}

const stampOf = (one: unknown): { id: string; at: number } | null => {
  const { id, updatedAt } = (one ?? {}) as { id?: unknown; updatedAt?: unknown };
  return typeof id === "string" && id ? { id, at: Number(updatedAt) || 0 } : null;
};

/** Every page over there, in its last version. */
export async function classicPages(): Promise<Theirs[]> {
  const pages = new Map<string, Theirs>();
  for (const one of (await ask<unknown[]>(META, (store) => store.getAll()).catch(() => null)) ?? []) {
    const stamp = stampOf(one);
    if (stamp) pages.set(stamp.id, { ...stamp, read: () => ask<unknown>(DOCS, (store) => store.get(stamp.id)) });
  }
  // Without a database they keep their pages here. So did this design for a moment, in windows that were closing.
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(LS_PREFIX)) continue;
      const read = async (): Promise<unknown> => JSON.parse(localStorage.getItem(key) ?? "null");
      const stamp = stampOf(await read().catch(() => null));
      if (stamp && stamp.at > (pages.get(stamp.id)?.at ?? -1)) pages.set(stamp.id, { ...stamp, read });
    }
  } catch {
    // This browser has no localStorage for the page.
  }
  return [...pages.values()];
}

/** The page that is open over there. */
export function classicOpen(): string | null {
  try {
    return localStorage.getItem(CURRENT_KEY);
  } catch {
    return null;
  }
}

/** Deletes everything the classic design keeps. */
export async function clearClassic(): Promise<void> {
  const db = await openTheirs();
  if (db)
    try {
      const stores = [...db.objectStoreNames];
      if (stores.length)
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(stores, "readwrite");
          for (const store of stores) tx.objectStore(store).clear();
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(tx.error ?? new Error("Storage error"));
        });
    } finally {
      db.close();
    }
  for (const key of Object.keys(localStorage)) if (key.startsWith(LS_PREFIX) || key === CURRENT_KEY) localStorage.removeItem(key);
}

const SAMPLES = ["Untitled page", "Mira Solano (creator)", "Kiln & Clay (shop)", "Nova Harbor (musician)", "Dara Whitfield (freelancer)", "Olivo Trattoria (restaurant)"];

/**
 * Whoever only looks into the classic builder leaves a page there: the empty one or an example, stored without a
 * change. Nobody has made it, so it does not come over. A copy of such a page has another name.
 */
export function isSample(raw: unknown): boolean {
  const { version, name, createdAt, updatedAt, blocks } = (raw ?? {}) as Record<string, unknown>;
  if (version !== 1 || createdAt !== updatedAt || !createdAt || !Array.isArray(blocks)) return false;
  if (!SAMPLES.some((one) => name === one || name === t(one))) return false;
  const parts = blocks as { id?: unknown; type?: unknown; url?: unknown }[];
  if (name === SAMPLES[0] || name === t(SAMPLES[0])) return parts.map(({ type, url }) => url ?? type).join() === "https://example.com,https://example.com/project,social";
  return parts.every(({ id }) => typeof id === "string" && id.startsWith("ex-"));
}

/**
 * Where a page from over there goes here. One that nobody has changed here since makes room for its new version.
 * After changes on both sides both stay, and the one that comes stands beside the other one.
 * `here` gives the time stamp of a page of this design, if there is one with this id.
 */
export function placeFor(id: string, before: Taken | undefined, here: (id: string) => number | undefined): { id: string; beside: boolean } | "new" {
  const mine = before?.mine || id;
  const stamp = here(mine);
  if (stamp !== undefined) return before?.mine && stamp === before.at ? { id: mine, beside: mine !== id } : "new";
  return here(id) === undefined ? { id, beside: false } : "new";
}
